import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export const FEEDBACK_KINDS = ['bug', 'idea', 'other'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

/** One message from an owner or a customer, for the admin. */
export class Feedback extends Model<InferAttributes<Feedback>, InferCreationAttributes<Feedback>> {
  declare id: CreationOptional<string>;
  declare kind: FeedbackKind;
  declare message: string;
  declare fromRole: 'owner' | 'customer';
  declare ownerId: CreationOptional<string | null>;
  declare customerId: CreationOptional<string | null>;
  /** The page it was sent from, like /owner/offers */
  declare page: CreationOptional<string | null>;
  /** The browser's user agent, which helps with bugs */
  declare device: CreationOptional<string | null>;
  declare isDone: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
}

Feedback.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    kind: { type: DataTypes.STRING, allowNull: false },
    message: { type: DataTypes.STRING(1000), allowNull: false },
    fromRole: { type: DataTypes.STRING, allowNull: false },
    ownerId: DataTypes.UUID,
    customerId: DataTypes.UUID,
    page: DataTypes.STRING(200),
    device: DataTypes.STRING(300),
    isDone: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'feedback', updatedAt: false },
);

/** Whether the feedback button is shown. One row, set by the admin. */
export class FeedbackSettings extends Model<
  InferAttributes<FeedbackSettings>,
  InferCreationAttributes<FeedbackSettings>
> {
  declare id: number;
  declare isOn: boolean;
}

FeedbackSettings.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    isOn: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { sequelize, tableName: 'feedback_settings', timestamps: false },
);
