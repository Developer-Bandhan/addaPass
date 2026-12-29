import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

// All money is in whole rupees.

/** One row with the rules for all shops. */
export class BillingSettings extends Model<
  InferAttributes<BillingSettings>,
  InferCreationAttributes<BillingSettings>
> {
  declare id: CreationOptional<number>;
  declare trialDays: number;
  /** Branches and counter phones in the free days. */
  declare trialBranches: CreationOptional<number>;
  declare trialCounters: CreationOptional<number>;
  /** Days after the end of the plan in which everything still works. */
  declare graceDays: number;
  /** The number owners can call about payments. */
  declare supportPhone: CreationOptional<string | null>;
}

BillingSettings.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    trialDays: { type: DataTypes.INTEGER, allowNull: false },
    trialBranches: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3 },
    trialCounters: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3 },
    graceDays: { type: DataTypes.INTEGER, allowNull: false },
    supportPhone: DataTypes.STRING,
  },
  { sequelize, tableName: 'billing_settings', timestamps: false },
);

/** Something an owner can buy: a number of months for a price. */
export class Plan extends Model<InferAttributes<Plan>, InferCreationAttributes<Plan>> {
  declare id: CreationOptional<string>;
  declare months: number;
  declare price: number;
  /** How many open branches, and how many counter phones in all of them together. */
  declare branches: CreationOptional<number>;
  declare counters: CreationOptional<number>;
  /** Shown crossed out beside the price. */
  declare oldPrice: CreationOptional<number | null>;
  /** A short text like "Best value". */
  declare label: CreationOptional<string | null>;
  declare isActive: CreationOptional<boolean>;
  /** Shown as "Most popular": the dark card on the website, picked first on the plan page. One at most for each number of branches. */
  declare isPopular: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
}

Plan.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    months: { type: DataTypes.INTEGER, allowNull: false },
    price: { type: DataTypes.INTEGER, allowNull: false },
    branches: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    counters: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    oldPrice: DataTypes.INTEGER,
    label: DataTypes.STRING,
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    isPopular: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'plans', updatedAt: false },
);

export const DISCOUNT_KINDS = ['percent', 'rupees'] as const;
export type DiscountKind = (typeof DISCOUNT_KINDS)[number];

/** Money off a plan, for shops. (Offers to customers are in the notifications module.) */
export class Discount extends Model<InferAttributes<Discount>, InferCreationAttributes<Discount>> {
  declare id: CreationOptional<string>;
  declare title: string;
  /** Capital letters. null: every shop gets it without typing a code. */
  declare code: CreationOptional<string | null>;
  declare kind: DiscountKind;
  declare value: number;
  /** The last day, in India. Example: "2026-12-31" */
  declare endsOn: CreationOptional<string | null>;
  declare maxUses: CreationOptional<number | null>;
  /** Only for shops that have never paid. */
  declare isFirstOnly: CreationOptional<boolean>;
  declare isActive: CreationOptional<boolean>;
  /** The plans it works for. null: every plan. */
  declare planIds: CreationOptional<string[] | null>;
  declare createdAt: CreationOptional<Date>;
}

Discount.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    title: { type: DataTypes.STRING, allowNull: false },
    code: DataTypes.STRING,
    kind: { type: DataTypes.STRING, allowNull: false },
    value: { type: DataTypes.INTEGER, allowNull: false },
    endsOn: DataTypes.DATEONLY,
    maxUses: DataTypes.INTEGER,
    isFirstOnly: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    planIds: DataTypes.ARRAY(DataTypes.UUID),
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'discounts', updatedAt: false },
);

/** How the admin can enter a payment by hand. */
export const MANUAL_METHODS = ['cash', 'upi', 'bank'] as const;
export type PaymentMethod = 'online' | (typeof MANUAL_METHODS)[number];
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled';

export class Payment extends Model<InferAttributes<Payment>, InferCreationAttributes<Payment>> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  declare months: number;
  /** The plan's limits, and the shop's limits before, to undo it. */
  declare branches: CreationOptional<number>;
  declare counters: CreationOptional<number>;
  declare branchesBefore: CreationOptional<number | null>;
  declare countersBefore: CreationOptional<number | null>;
  declare price: number;
  declare discount: CreationOptional<number>;
  declare amount: number;
  declare discountId: CreationOptional<string | null>;
  declare method: PaymentMethod;
  declare status: CreationOptional<PaymentStatus>;
  declare providerRef: CreationOptional<string | null>;
  declare note: CreationOptional<string | null>;
  declare endedBefore: CreationOptional<Date | null>;
  declare endsAfter: CreationOptional<Date | null>;
  declare paidAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
}

Payment.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    months: { type: DataTypes.INTEGER, allowNull: false },
    branches: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    counters: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    branchesBefore: DataTypes.INTEGER,
    countersBefore: DataTypes.INTEGER,
    price: { type: DataTypes.INTEGER, allowNull: false },
    discount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    amount: { type: DataTypes.INTEGER, allowNull: false },
    discountId: DataTypes.UUID,
    method: { type: DataTypes.STRING, allowNull: false },
    status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'pending' },
    providerRef: DataTypes.STRING,
    note: DataTypes.STRING,
    endedBefore: DataTypes.DATE,
    endsAfter: DataTypes.DATE,
    paidAt: DataTypes.DATE,
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'payments', updatedAt: false },
);

/** A change that the admin made, shown in the activity of the admin panel. */
export class AdminAction extends Model<
  InferAttributes<AdminAction>,
  InferCreationAttributes<AdminAction>
> {
  declare id: CreationOptional<string>;
  declare shopId: CreationOptional<string | null>;
  declare text: string;
  declare createdAt: CreationOptional<Date>;
}

AdminAction.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: DataTypes.UUID,
    text: { type: DataTypes.STRING, allowNull: false },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'admin_actions', updatedAt: false },
);
