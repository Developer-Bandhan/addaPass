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

/** Allows `points` uses per key in each `minutes` window. Counters are kept in PostgreSQL. */
export function createLimiter(name: string, points: number, minutes: number): Limiter {
  const limiter = new RateLimiterPostgres({
    storeClient: sequelize,
    storeType: 'sequelize',
    tableName: 'rate_limits',
    tableCreated: true,
    keyPrefix: name,
    points,
    duration: minutes * 60,
  });

  return {
    async use(key) {
      try {
        await limiter.consume(key);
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
      await limiter.reward(key);
    },
    async reset(key) {
      await limiter.delete(key);
    },
  };
}
