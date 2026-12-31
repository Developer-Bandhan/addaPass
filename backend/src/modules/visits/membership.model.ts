import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class Membership extends Model<
  InferAttributes<Membership>,
  InferCreationAttributes<Membership>
> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  declare customerId: string;
  declare currentCount: CreationOptional<number>;
  declare totalVisits: CreationOptional<number>;
  declare totalRedeemed: CreationOptional<number>;
  /** The visits of the last smaller gift taken on this card. See reward-steps.ts. */
  declare lastRewardVisits: CreationOptional<number>;
  /** The first visit on the card as it is now, and when the card before it ran out. See card-expiry.service.ts. */
  declare cardStartedAt: CreationOptional<Date | null>;
  declare cardExpiredAt: CreationOptional<Date | null>;
  /** The customer muted this shop's notifications. */
  declare notificationsOff: CreationOptional<boolean>;
  declare lastVisitAt: CreationOptional<Date | null>;
  /** The last "We miss you" alert, and which one it was. */
  declare comebackSentAt: CreationOptional<Date | null>;
  declare comebackNotificationId: CreationOptional<string | null>;
  declare joinedAt: CreationOptional<Date>;
}

Membership.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    customerId: { type: DataTypes.UUID, allowNull: false },
    currentCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    totalVisits: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    totalRedeemed: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    lastRewardVisits: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    cardStartedAt: DataTypes.DATE,
    cardExpiredAt: DataTypes.DATE,
    notificationsOff: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    lastVisitAt: DataTypes.DATE,
    comebackSentAt: DataTypes.DATE,
    comebackNotificationId: DataTypes.UUID,
    joinedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, tableName: 'memberships', timestamps: false },
);
