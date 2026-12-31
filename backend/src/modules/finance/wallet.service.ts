import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';

/** Smaller rises are refunds of failed SMS, not a recharge. OTP Flow takes ₹100 or more. */
const SMALLEST_RECHARGE = 50;

/**
 * Compares the SMS wallet with what it held before. More money than expected means the admin
 * recharged it: that is saved with today's date, so nobody has to type it in.
 * `askedAt` is when OTP Flow was asked: an answer older than the last one is left out, or a slow
 * answer from before a recharge would make the same recharge count twice.
 * Never fails the login or the page that called it.
 */
export async function noteWalletBalance(
  balance: number | null,
  cost: number,
  askedAt: Date,
): Promise<void> {
  if (balance === null) return;
  try {
    await sequelize.transaction(async (transaction) => {
      const [before] = await sequelize.query<{ balance: number | null; seenAt: Date | null }>(
        `SELECT wallet_balance::float8 AS balance, wallet_seen_at AS "seenAt"
         FROM otp_settings WHERE id = 1 FOR UPDATE`,
        { type: QueryTypes.SELECT, transaction },
      );
      if (!before || (before.seenAt && askedAt < before.seenAt)) return;
      await sequelize.query(
        'UPDATE otp_settings SET wallet_balance = :balance, wallet_seen_at = :now WHERE id = 1',
        { replacements: { balance, now: new Date() }, transaction },
      );
      // Seen for the first time: nobody knows when that money came.
      if (before.balance === null) return;
      const added = Math.round(balance - (before.balance - cost));
      if (added < SMALLEST_RECHARGE) return;
      await sequelize.query(
        `INSERT INTO expenses (kind, amount, spent_on, is_automatic)
         VALUES ('recharge', :added, (now() AT TIME ZONE 'Asia/Kolkata')::date, true)`,
        { replacements: { added }, transaction },
      );
    });
  } catch (err) {
    console.error('Could not note the SMS wallet:', err);
  }
}
