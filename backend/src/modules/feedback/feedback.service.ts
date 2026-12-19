import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { createLimiter } from '../../utils/rate-limit';
import { logAction } from '../billing/admin-billing.service';
import { Feedback, FeedbackSettings, type FeedbackKind } from './feedback.model';

// Enough for real use, and stops one person filling the list.
const sendLimiter = createLimiter('feedback', 5, 60);
const LATEST = 200;

export const isFeedbackOn = async (): Promise<boolean> =>
  (await FeedbackSettings.findByPk(1, { rejectOnEmpty: true })).isOn;

export interface FeedbackInput {
  kind: FeedbackKind;
  message: string;
  page: string | null;
}

export interface Sender {
  role: 'owner' | 'customer';
  id: string;
  device: string | null;
}

export async function sendFeedback(sender: Sender, input: FeedbackInput): Promise<void> {
  if (!(await isFeedbackOn())) {
    throw new AppError(403, 'FEEDBACK_OFF', 'Feedback is closed right now.');
  }
  await sendLimiter.use(`${sender.role}:${sender.id}`);
  await Feedback.create({
    ...input,
    fromRole: sender.role,
    ownerId: sender.role === 'owner' ? sender.id : null,
    customerId: sender.role === 'customer' ? sender.id : null,
    device: sender.device?.slice(0, 300) ?? null,
  });
}

export interface FeedbackRow {
  id: string;
  kind: FeedbackKind;
  message: string;
  fromRole: 'owner' | 'customer';
  name: string | null;
  phone: string | null;
  /** The owner's shops, or the shops the customer joined */
  shops: string[];
  page: string | null;
  device: string | null;
  isDone: boolean;
  createdAt: Date;
}

const SHOW = { new: 'NOT f.is_done', done: 'f.is_done', all: 'TRUE' } as const;

/** The latest feedback, newest first, and how many are new and done. */
export async function listFeedback(show: keyof typeof SHOW) {
  const [items, [counts]] = await Promise.all([
    sequelize.query<FeedbackRow>(
      `SELECT f.id, f.kind, f.message, f.from_role AS "fromRole", f.page, f.device,
              f.is_done AS "isDone", f.created_at AS "createdAt",
              COALESCE(o.name, c.name) AS name, COALESCE(o.phone, c.phone) AS phone,
              COALESCE(
                CASE WHEN f.owner_id IS NOT NULL
                  THEN (SELECT array_agg(s.name ORDER BY s.created_at) FROM shops s WHERE s.owner_id = f.owner_id)
                  ELSE (SELECT array_agg(s.name ORDER BY m.joined_at) FROM memberships m
                        JOIN shops s ON s.id = m.shop_id WHERE m.customer_id = f.customer_id)
                END, '{}') AS shops
       FROM feedback f
       LEFT JOIN owners o ON o.id = f.owner_id
       LEFT JOIN customers c ON c.id = f.customer_id
       WHERE ${SHOW[show]}
       ORDER BY f.created_at DESC LIMIT ${LATEST}`,
      { type: QueryTypes.SELECT },
    ),
    sequelize.query<{ new: number; done: number }>(
      `SELECT (count(*) FILTER (WHERE NOT is_done))::int AS new,
              (count(*) FILTER (WHERE is_done))::int AS done
       FROM feedback`,
      { type: QueryTypes.SELECT },
    ),
  ]);
  return { items, counts: counts!, isOn: await isFeedbackOn() };
}

export async function markDone(feedbackId: string, done: boolean): Promise<void> {
  const [changed] = await Feedback.update({ isDone: done }, { where: { id: feedbackId } });
  if (changed === 0) throw new AppError(404, 'FEEDBACK_NOT_FOUND', 'This feedback was not found.');
}

/** Messages the admin has not marked done yet: the number in the admin menu. */
export const countNewFeedback = (): Promise<number> => Feedback.count({ where: { isDone: false } });

export async function setFeedbackOn(isOn: boolean): Promise<void> {
  await FeedbackSettings.update({ isOn }, { where: { id: 1 } });
  await logAction(null, isOn ? 'Turned the feedback button on' : 'Turned the feedback button off');
}
