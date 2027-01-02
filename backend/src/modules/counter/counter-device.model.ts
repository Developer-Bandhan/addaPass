import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class CounterDevice extends Model<
  InferAttributes<CounterDevice>,
  InferCreationAttributes<CounterDevice>
> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  /** The branch, or null for the first one. */
  declare branchId: CreationOptional<string | null>;
  declare tokenHash: string;
  declare name: string;
  /** Set up with a link for the staff of the branch: it can accept visits and give free items. */
  declare isStaff: CreationOptional<boolean>;
  declare lastSeenAt: CreationOptional<Date | null>;
  declare revokedAt: CreationOptional<Date | null>;
}

CounterDevice.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    branchId: DataTypes.UUID,
    tokenHash: { type: DataTypes.STRING, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    isStaff: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    lastSeenAt: DataTypes.DATE,
    revokedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'counter_devices', timestamps: false },
);
