import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class NotificationOpen extends Model<
  InferAttributes<NotificationOpen>,
  InferCreationAttributes<NotificationOpen>
> {
  declare id: CreationOptional<string>;
  declare notificationId: string;
  declare customerId: string;
  declare openedAt: CreationOptional<Date>;
}

NotificationOpen.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    notificationId: { type: DataTypes.UUID, allowNull: false },
    customerId: { type: DataTypes.UUID, allowNull: false },
    openedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, tableName: 'notification_opens', timestamps: false },
);
