import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class Notification extends Model<
  InferAttributes<Notification>,
  InferCreationAttributes<Notification>
> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  declare title: string;
  declare body: string;
  declare imageUrl: CreationOptional<string | null>;
  /** "comeback": the members this "We miss you" alert was meant for (see comeback.service.ts). */
  declare audience: 'all' | 'inactive' | 'one_away' | 'member' | 'comeback';
  declare audienceDays: CreationOptional<number | null>;
  /** Only for audience "member". */
  declare customerId: CreationOptional<string | null>;
  /** Sending continues after this customer when the server restarts halfway. */
  declare cursorCustomerId: CreationOptional<string | null>;
  declare isAutomatic: CreationOptional<boolean>;
  /** Sent with an extra offer from the admin: not counted against the limits. */
  declare isExtra: CreationOptional<boolean>;
  declare status: CreationOptional<'pending' | 'sending' | 'sent' | 'failed'>;
  declare sentCount: CreationOptional<number>;
  declare openedCount: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
}

Notification.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    title: { type: DataTypes.STRING, allowNull: false },
    body: { type: DataTypes.STRING, allowNull: false },
    imageUrl: DataTypes.STRING,
    audience: { type: DataTypes.STRING, allowNull: false },
    audienceDays: DataTypes.INTEGER,
    customerId: DataTypes.UUID,
    cursorCustomerId: DataTypes.UUID,
    isAutomatic: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    isExtra: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'pending' },
    sentCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    openedCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'notifications', updatedAt: false },
);
