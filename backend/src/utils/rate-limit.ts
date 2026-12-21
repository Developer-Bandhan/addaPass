import { RateLimiterPostgres, RateLimiterRes } from 'rate-limiter-flexible';
import { sequelize } from '../database';
import { AppError } from './app-error';

export interface Limiter {
  /** Uses one point for `key`. Throws a 429 error when none are left. */
  use(key: string): Promise<void>;
  /** Gives one point back, for attempts that should not count. */
  refund(key: string): Promise<void>;
  /** Forgets everything counted for `key`. */
  reset(key: string): Promise<void>;
}

/**
 * Allows `points` uses per key in each `minutes` window. Counters are kept in PostgreSQL.
 * `points` may be read each time (a rule the admin changes); the counts are kept when it changes.
 */
export function createLimiter(
  name: string,
  points: number | (() => Promise<number>),
  minutes: number,
): Limiter {
  // One limiter per number of points. They share the counts, which are stored under `name`.
  const limiters = new Map<number, RateLimiterPostgres>();
  async function limiter(): Promise<RateLimiterPostgres> {
    const max = typeof points === 'number' ? points : await points();
    let found = limiters.get(max);
    if (!found) {
      found = new RateLimiterPostgres({
        storeClient: sequelize,
        storeType: 'sequelize',
        tableName: 'rate_limits',
        tableCreated: true,
        keyPrefix: name,
        points: max,
        duration: minutes * 60,
      });
      limiters.set(max, found);
    }
    return found;
  }

  return {
    async use(key) {
      try {
        await (await limiter()).consume(key);
      } catch (err) {
        if (!(err instanceof RateLimiterRes)) throw err;
        const wait = Math.max(1, Math.ceil(err.msBeforeNext / 60_000));
        throw new AppError(
          429,
          'TOO_MANY_TRIES',
          `Too many tries. Please wait ${wait} ${wait === 1 ? 'minute' : 'minutes'} and try again.`,
        );
      }
    },
    async refund(key) {
      await (await limiter()).reward(key);
    },
    async reset(key) {
      await (await limiter()).delete(key);
    },
  };
}
