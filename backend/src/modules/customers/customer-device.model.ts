import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class CustomerDevice extends Model<
  InferAttributes<CustomerDevice>,
  InferCreationAttributes<CustomerDevice>
> {
  declare id: CreationOptional<string>;
  declare customerId: string;
  declare sessionTokenHash: string;
  declare userAgent: CreationOptional<string | null>;
  declare lastSeenAt: CreationOptional<Date | null>;
  /** Made after a correct OTP. False only for sessions from before OTP was needed to join. */
  declare isVerified: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
}

CustomerDevice.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    customerId: { type: DataTypes.UUID, allowNull: false },
    sessionTokenHash: { type: DataTypes.STRING, allowNull: false },
    userAgent: DataTypes.STRING,
    lastSeenAt: DataTypes.DATE,
    isVerified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'customer_devices', updatedAt: false },
);
