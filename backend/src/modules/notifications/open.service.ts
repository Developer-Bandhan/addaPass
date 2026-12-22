import { Op, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { Shop } from '../shops/shop.model';
import { Membership } from '../visits/membership.model';
import { NotificationOpen } from './notification-open.model';
import { Notification } from './notification.model';

const VISIT_LINK_HOURS = 48;

/** Records that a customer opened a notification. Opening it again is not counted again. */
export async function openNotification(
  customerId: string,
  notificationId: string,
): Promise<{ notification: Notification; shop: Shop; membership: Membership }> {
  const notification = await Notification.findByPk(notificationId);
  const isForCustomer =
    notification && (!notification.customerId || notification.customerId === customerId);
  const membership =
    isForCustomer &&
    (await Membership.findOne({ where: { shopId: notification.shopId, customerId } }));
  // An offer of a shop the admin turned off looks like it does not exist.
  const shop = membership && (await Shop.findByPk(notification.shopId));
  if (!membership || !shop || shop.turnedOffAt) {
    throw new AppError(404, 'OFFER_NOT_FOUND', 'This offer was not found.');
  }

  await sequelize.transaction(async (transaction) => {
    await NotificationOpen.bulkCreate([{ notificationId, customerId }], {
      ignoreDuplicates: true,
      transaction,
    });
    await Notification.update(
      {
        openedCount: sequelize.literal(
          '(SELECT count(*) FROM notification_opens o WHERE o.notification_id = "notifications"."id")',
        ),
      },
      { where: { id: notificationId }, transaction },
    );
  });

  return { notification, shop, membership };
}

/** The notification that probably brought this customer in: the last one opened within 48 hours. */
export async function findRecentOpen(
  shopId: string,
  customerId: string,
  transaction: Transaction,
): Promise<string | null> {
  const open = await NotificationOpen.findOne({
    where: {
      customerId,
      openedAt: { [Op.gt]: new Date(Date.now() - VISIT_LINK_HOURS * 60 * 60 * 1000) },
    },
    include: [{ model: Notification, as: 'notification', where: { shopId }, attributes: [] }],
    order: [['openedAt', 'DESC']],
    transaction,
  });
  return open?.notificationId ?? null;
}
