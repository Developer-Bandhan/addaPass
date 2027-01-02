import { Branch } from '../modules/branches/branch.model';
import { BillQr } from '../modules/counter/bill-qr.model';
import { CounterDevice } from '../modules/counter/counter-device.model';
import { StaffLink } from '../modules/counter/staff-link.model';
import { CustomerDevice } from '../modules/customers/customer-device.model';
import { Customer } from '../modules/customers/customer.model';
import { NotificationOpen } from '../modules/notifications/notification-open.model';
import { Notification } from '../modules/notifications/notification.model';
import { PushSubscription } from '../modules/notifications/push-subscription.model';
import { OwnerSession } from '../modules/owners/owner-session.model';
import { Owner } from '../modules/owners/owner.model';
import { Redemption } from '../modules/redemptions/redemption.model';
import { Shop } from '../modules/shops/shop.model';
import { CountAdjustment } from '../modules/visits/count-adjustment.model';
import { Membership } from '../modules/visits/membership.model';
import { PendingVisit } from '../modules/visits/pending-visit.model';
import { VisitRequest } from '../modules/visit-requests/visit-request.model';
import { Visit } from '../modules/visits/visit.model';

let done = false;

/** Links all models together. Safe to call more than once. */
export function setupAssociations(): void {
  if (done) return;
  done = true;

  Owner.hasMany(OwnerSession, { foreignKey: 'ownerId', as: 'sessions' });
  OwnerSession.belongsTo(Owner, { foreignKey: 'ownerId', as: 'owner' });

  Owner.hasMany(Shop, { foreignKey: 'ownerId', as: 'shops' });
  Shop.belongsTo(Owner, { foreignKey: 'ownerId', as: 'owner' });

  Shop.hasMany(CounterDevice, { foreignKey: 'shopId', as: 'counterDevices' });
  CounterDevice.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });

  Shop.hasMany(StaffLink, { foreignKey: 'shopId', as: 'staffLinks' });
  StaffLink.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });

  Shop.hasMany(Branch, { foreignKey: 'shopId', as: 'branches' });
  Branch.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });

  Shop.hasMany(BillQr, { foreignKey: 'shopId', as: 'billQrs' });
  BillQr.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });

  Customer.hasMany(CustomerDevice, { foreignKey: 'customerId', as: 'devices' });
  CustomerDevice.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });

  CustomerDevice.hasMany(PushSubscription, {
    foreignKey: 'customerDeviceId',
    as: 'pushSubscriptions',
  });
  PushSubscription.belongsTo(CustomerDevice, { foreignKey: 'customerDeviceId', as: 'device' });

  Shop.hasMany(Membership, { foreignKey: 'shopId', as: 'memberships' });
  Membership.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });
  Customer.hasMany(Membership, { foreignKey: 'customerId', as: 'memberships' });
  Membership.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });

  Shop.hasMany(Visit, { foreignKey: 'shopId', as: 'visits' });
  Visit.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });
  Customer.hasMany(Visit, { foreignKey: 'customerId', as: 'visits' });
  Visit.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });
  Notification.hasMany(Visit, { foreignKey: 'notificationId', as: 'visits' });
  Visit.belongsTo(Notification, { foreignKey: 'notificationId', as: 'notification' });

  Shop.hasMany(PendingVisit, { foreignKey: 'shopId', as: 'pendingVisits' });
  PendingVisit.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });

  Shop.hasMany(VisitRequest, { foreignKey: 'shopId', as: 'visitRequests' });
  VisitRequest.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });
  VisitRequest.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });

  Shop.hasMany(CountAdjustment, { foreignKey: 'shopId', as: 'countAdjustments' });
  CountAdjustment.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });
  CountAdjustment.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });
  CountAdjustment.belongsTo(Owner, { foreignKey: 'ownerId', as: 'owner' });

  Shop.hasMany(Redemption, { foreignKey: 'shopId', as: 'redemptions' });
  Redemption.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });
  Customer.hasMany(Redemption, { foreignKey: 'customerId', as: 'redemptions' });
  Redemption.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });

  Shop.hasMany(Notification, { foreignKey: 'shopId', as: 'notifications' });
  Notification.belongsTo(Shop, { foreignKey: 'shopId', as: 'shop' });
  Notification.hasMany(NotificationOpen, { foreignKey: 'notificationId', as: 'opens' });
  NotificationOpen.belongsTo(Notification, { foreignKey: 'notificationId', as: 'notification' });
  NotificationOpen.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });
}
