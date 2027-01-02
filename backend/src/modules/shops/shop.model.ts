import type { RewardAlerts } from '../notifications/reward-alerts.service';
import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import {
  DEFAULT_VISITS_REQUIRED,
  DEFAULT_VISIT_GAP_MINUTES,
  DEFAULT_VISIT_RADIUS,
} from '../../config/constants';
import { sequelize } from '../../database';
import type { RewardStep } from '../visits/reward-steps';
import type { PosterSettings } from './poster';
import type { SocialLinks } from './social-links';

/**
 * How the shop confirms that it gave a free item.
 * scan: the shop scans the QR on the customer's ticket with its own phone.
 * tap: the shop taps a button on the customer's phone.
 */
export const REDEEM_MODES = ['scan', 'tap'] as const;
export type RedeemMode = (typeof REDEEM_MODES)[number];

/**
 * How visits are counted.
 * counter: a screen shows a QR that changes every 30 seconds, and a scan counts at once.
 * approve: a printed QR, the customer must be at the shop, and the shop accepts each visit.
 */
export const VISIT_MODES = ['counter', 'approve'] as const;
export type VisitMode = (typeof VISIT_MODES)[number];

export class Shop extends Model<
  InferAttributes<Shop>,
  InferCreationAttributes<Shop>
> {
  declare id: CreationOptional<string>;
  declare ownerId: string;
  declare name: string;
  declare logoUrl: CreationOptional<string | null>;
  declare phone: CreationOptional<string | null>;
  declare mapsUrl: CreationOptional<string | null>;
  /** Full addresses of the shop's social pages. */
  declare socialLinks: CreationOptional<SocialLinks>;
  declare rewardText: string;
  /** A picture of the free item, or null. */
  declare rewardImageUrl: CreationOptional<string | null>;
  declare visitsRequired: CreationOptional<number>;
  /** Smaller gifts before the free item. See visits/reward-steps.ts. */
  declare extraRewards: CreationOptional<RewardStep[]>;
  /** Days to fill the card. Null: no limit. See visits/card-expiry.service.ts. */
  declare rewardDays: CreationOptional<number | null>;
  declare rewardDaysFrom: CreationOptional<Date | null>;
  declare visitGapMinutes: CreationOptional<number>;
  declare redeemMode: CreationOptional<RedeemMode>;
  declare visitMode: CreationOptional<VisitMode>;
  /** Where the shop is. Needed for the visit mode 'approve'. */
  declare latitude: CreationOptional<number | null>;
  declare longitude: CreationOptional<number | null>;
  /** Metres from there where a visit can be sent. See visit-requests/location.ts. */
  declare visitRadius: CreationOptional<number>;
  /** Only a bill of this many rupees gives a visit. Null: every scan. See counter/bill-qr.service.ts. */
  declare minBill: CreationOptional<number | null>;
  /** The end of the free trial or of the paid months. See the billing module. */
  declare planEndsAt: CreationOptional<Date>;
  /** What the plan allows. Extra counter phones are a gift of the admin. See branches/branch.service.ts. */
  declare maxBranches: CreationOptional<number>;
  declare maxCounters: CreationOptional<number>;
  declare extraCounters: CreationOptional<number>;
  /** The owner's name for the first branch. Null: "Main branch". */
  declare mainBranchName: CreationOptional<string | null>;
  /** The owner closed the first branch, to keep other ones open. */
  declare mainBranchClosedAt: CreationOptional<Date | null>;
  /** True until the first payment. */
  declare isTrial: CreationOptional<boolean>;
  /** Signs the rotating QR. Never send it to the client or log it. */
  /** Offers per 30 days and per day. Null: the limits for all shops (offer_settings). */
  declare offersPerMonth: CreationOptional<number | null>;
  declare offersPerDay: CreationOptional<number | null>;
  /** Offers the admin gave for special days. They do not count against the limits. */
  declare extraOffers: CreationOptional<number>;
  /** The admin stopped this shop's offers. */
  declare offersStopped: CreationOptional<boolean>;
  /** The admin turned the limits off for this shop. */
  declare offersUnlimited: CreationOptional<boolean>;
  /** "We miss you" alert after this many days away. Null: off. See comeback.service.ts. */
  declare comebackDays: CreationOptional<number | null>;
  declare comebackTitle: CreationOptional<string | null>;
  declare comebackBody: CreationOptional<string | null>;
  /** The owner's reward alert settings. Null: the ready-made ones. See reward-alerts.service.ts. */
  declare rewardAlerts: CreationOptional<Partial<RewardAlerts> | null>;
  /** The owner's own words and photo on the wall poster. Null: the ready-made poster. */
  declare poster: CreationOptional<PosterSettings | null>;
  declare qrSecret: string;
  /** Set when the admin turned the shop off: owner app, counter, scans and alerts stop. null: on. */
  declare turnedOffAt: CreationOptional<Date | null>;
  /** Why, for the admin only. */
  declare turnedOffReason: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Shop.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    ownerId: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    logoUrl: DataTypes.STRING,
    phone: DataTypes.STRING,
    mapsUrl: DataTypes.STRING,
    socialLinks: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    rewardText: { type: DataTypes.STRING, allowNull: false },
    rewardImageUrl: DataTypes.STRING,
    visitsRequired: { type: DataTypes.INTEGER, allowNull: false, defaultValue: DEFAULT_VISITS_REQUIRED },
    extraRewards: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    rewardDays: DataTypes.INTEGER,
    rewardDaysFrom: DataTypes.DATE,
    visitGapMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: DEFAULT_VISIT_GAP_MINUTES },
    redeemMode: { type: DataTypes.STRING, allowNull: false, defaultValue: 'scan' },
    visitMode: { type: DataTypes.STRING, allowNull: false, defaultValue: 'counter' },
    latitude: DataTypes.DOUBLE,
    longitude: DataTypes.DOUBLE,
    visitRadius: { type: DataTypes.INTEGER, allowNull: false, defaultValue: DEFAULT_VISIT_RADIUS },
    minBill: DataTypes.INTEGER,
    planEndsAt: DataTypes.DATE,
    maxBranches: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    maxCounters: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    extraCounters: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    mainBranchName: DataTypes.STRING,
    mainBranchClosedAt: DataTypes.DATE,
    isTrial: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    offersPerMonth: DataTypes.INTEGER,
    offersPerDay: DataTypes.INTEGER,
    extraOffers: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    offersStopped: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    turnedOffAt: DataTypes.DATE,
    turnedOffReason: DataTypes.STRING,
    offersUnlimited: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    comebackDays: DataTypes.INTEGER,
    comebackTitle: DataTypes.STRING,
    comebackBody: DataTypes.STRING,
    rewardAlerts: DataTypes.JSONB,
    poster: DataTypes.JSONB,
    qrSecret: { type: DataTypes.STRING, allowNull: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'shops' },
);

/** The smallest bill as it works now. With the printed QR the shop accepts each visit itself, so there is none. */
export const activeMinBill = (shop: Shop, visitMode: VisitMode | 'both'): number | null =>
  visitMode === 'approve' ? null : shop.minBill;
