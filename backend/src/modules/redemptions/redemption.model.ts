import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';
import type { RedeemMode } from '../shops/shop.model';

/** active: the customer can still get the item. given: the shop gave it. expired: an old ticket. */
export type RedemptionStatus = 'active' | 'given' | 'expired';

/** list: from the owner's list of free items to give. */
export type GivenMode = RedeemMode | 'list';

export class Redemption extends Model<
  InferAttributes<Redemption>,
  InferCreationAttributes<Redemption>
> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  /** Where the customer took the ticket, or null for the first branch. */
  declare branchId: CreationOptional<string | null>;
  declare customerId: string;
  declare status: CreationOptional<RedemptionStatus>;
  /** What the ticket is for. null on old tickets: they were for the shop's free item. */
  declare rewardText: CreationOptional<string | null>;
  /** Only on old tickets, from when they ended after 5 minutes. */
  declare expiresAt: CreationOptional<Date | null>;
  declare givenAt: CreationOptional<Date | null>;
  /** How the shop confirmed it. Shows which mode works better. */
  declare givenMode: CreationOptional<GivenMode | null>;
  /** The staff phone that gave it from its list. Null: the owner, or a tap on the customer's phone. */
  declare givenByDeviceId: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
}

Redemption.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    branchId: DataTypes.UUID,
    customerId: { type: DataTypes.UUID, allowNull: false },
    status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'active' },
    rewardText: DataTypes.STRING,
    expiresAt: DataTypes.DATE,
    givenAt: DataTypes.DATE,
    givenMode: DataTypes.STRING,
    givenByDeviceId: DataTypes.UUID,
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'redemptions', updatedAt: false },
);
