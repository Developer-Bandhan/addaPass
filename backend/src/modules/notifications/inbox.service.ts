import { QueryTypes, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { getSettings } from '../settings/settings.service';
import { membersSql, type Audience } from './audience.service';

/**
 * Offers stay in the app (user request, 2026-12-21): a customer who swiped the phone notification
 * away can still see the offer on the shop's card. Only the owner's offers, not automatic alerts
 * or "We miss you", and only for N days (admin Settings, default 30).
 */

export interface InboxOffer {
  id: string;
  shopId: string;
  title: string;
  body: string;
  imageUrl: string | null;
  createdAt: Date;
  /** Not opened yet by this customer. */
  isNew: boolean;
}

/**
 * Saves who an offer is for, when it is sent: every member in the group, also those who muted the
 * shop or have notifications off. They get no message on the phone, but see it in the app.
 */
export async function saveRecipients(
  notificationId: string,
  audience: Audience,
  transaction: Transaction,
): Promise<void> {
  const { sql, replacements } = membersSql(audience);
  await sequelize.query(
    `INSERT INTO notification_recipients (notification_id, customer_id)
     SELECT :recipientOf, m.customer_id ${sql}`,
    { replacements: { ...replacements, recipientOf: notificationId }, type: QueryTypes.INSERT, transaction },
  );
}

/** The customer's offers of the last 30 days, newest first. */
export const listInbox = async (customerId: string): Promise<InboxOffer[]> =>
  sequelize.query<InboxOffer>(
    `SELECT n.id, n.shop_id AS "shopId", n.title, n.body, n.image_url AS "imageUrl",
            n.created_at AS "createdAt",
            NOT EXISTS (SELECT 1 FROM notification_opens o
                        WHERE o.notification_id = n.id AND o.customer_id = r.customer_id) AS "isNew"
     FROM notification_recipients r
     JOIN notifications n ON n.id = r.notification_id
     JOIN memberships m ON m.shop_id = n.shop_id AND m.customer_id = r.customer_id
     WHERE r.customer_id = :customerId
       AND n.created_at > now() - make_interval(days => :days)
     ORDER BY n.created_at DESC
     LIMIT 200`,
    {
      replacements: { customerId, days: (await getSettings()).offerInboxDays },
      type: QueryTypes.SELECT,
    },
  );

/** Takes an offer out of this customer's list. Nobody else's list changes. */
export async function removeFromInbox(customerId: string, notificationId: string): Promise<void> {
  await sequelize.query(
    'DELETE FROM notification_recipients WHERE notification_id = :notificationId AND customer_id = :customerId',
    { replacements: { customerId, notificationId }, type: QueryTypes.DELETE },
  );
}
