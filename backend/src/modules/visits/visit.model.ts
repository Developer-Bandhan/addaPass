import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class Visit extends Model<
  InferAttributes<Visit>,
  InferCreationAttributes<Visit>
> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  /** The branch, or null for the first one. */
  declare branchId: CreationOptional<string | null>;
  declare customerId: string;
  declare notificationId: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
}

Visit.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    branchId: DataTypes.UUID,
    customerId: { type: DataTypes.UUID, allowNull: false },
    notificationId: DataTypes.UUID,
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'visits', updatedAt: false },
);
