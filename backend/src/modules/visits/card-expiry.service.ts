import type { Transaction } from 'sequelize';
import { sequelize } from '../../database';
import type { Shop } from '../shops/shop.model';
import type { Membership } from './membership.model';
import { REWARD_READY_SQL } from './reward-steps';

/**
 * A shop can give customers a number of days to fill the card, from its first visit. The last day
 * counts in full, in India. After it the card starts again from 0. A gift that was reached is
 * never lost: the card then takes no more visits, and starts again after the gift is taken.
 */

const CHECK_EVERY_MS = 10 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const INDIA_OFFSET_MS = 5.5 * 60 * 60_000;

/** The moment a card runs out, or null: no limit, an empty card, or a full one. */
export function cardEnd(shop: Shop, membership: Membership): Date | null {
  const { currentCount, cardStartedAt } = membership;
  if (!shop.rewardDays || currentCount === 0 || currentCount >= shop.visitsRequired) return null;
  const start = Math.max(cardStartedAt?.getTime() ?? 0, shop.rewardDaysFrom?.getTime() ?? 0);
  if (start === 0) return null;
  const day = Math.floor((start + INDIA_OFFSET_MS) / DAY_MS);
  return new Date((day + shop.rewardDays + 1) * DAY_MS - INDIA_OFFSET_MS);
}

export function isCardOver(shop: Shop, membership: Membership, at: Date): boolean {
  const end = cardEnd(shop, membership);
  return end !== null && end <= at;
}

// The same rule in SQL. `m` is memberships, `s` is shops. GREATEST leaves out nulls.
const CARD_END_SQL = `((date_trunc('day', GREATEST(m.card_started_at, s.reward_days_from) AT TIME ZONE 'Asia/Kolkata')
  + (s.reward_days + 1) * interval '1 day') AT TIME ZONE 'Asia/Kolkata')`;

const EMPTY_CARD = { currentCount: 0, lastRewardVisits: 0, cardStartedAt: null };

/** What a card looks like after its free item was taken. */
export const FINISHED_CARD = { ...EMPTY_CARD, cardExpiredAt: null };

/** Empties every card that ran out. A visit that waits for the shop's answer keeps its card. */
export async function expireCards(): Promise<void> {
  await sequelize.query(`
    UPDATE memberships SET current_count = 0, last_reward_visits = 0, card_started_at = NULL,
                           card_expired_at = over.ended
    FROM (
      SELECT m.id, ${CARD_END_SQL} AS ended
      FROM memberships m JOIN shops s ON s.id = m.shop_id
      WHERE s.reward_days IS NOT NULL AND m.current_count > 0
        AND ${CARD_END_SQL} <= now() AND NOT ${REWARD_READY_SQL}
        AND NOT EXISTS (SELECT 1 FROM visit_requests r
                        WHERE r.shop_id = m.shop_id AND r.customer_id = m.customer_id
                          AND r.status = 'waiting' AND r.created_at < ${CARD_END_SQL})
      FOR UPDATE OF m SKIP LOCKED
    ) over
    WHERE memberships.id = over.id`);
}

/** Empties one card if it ran out before `at` and no gift is ready. The caller has locked it. */
export async function expireCard(
  shop: Shop,
  membership: Membership,
  isGiftReady: boolean,
  at: Date,
  transaction: Transaction,
): Promise<void> {
  if (isGiftReady || !isCardOver(shop, membership, at)) return;
  await membership.update(
    { ...EMPTY_CARD, cardExpiredAt: cardEnd(shop, membership) },
    { transaction },
  );
}

let timer: NodeJS.Timeout | undefined;

const check = () =>
  expireCards().catch((err: unknown) => console.error('Emptying old cards failed:', err));

/** Looks for cards that ran out every 10 minutes. */
export function startCardExpiry(): void {
  timer ??= setInterval(() => void check(), CHECK_EVERY_MS);
  void check();
}

export function stopCardExpiry(): void {
  clearInterval(timer);
  timer = undefined;
}
