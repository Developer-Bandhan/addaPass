import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class CountAdjustment extends Model<
  InferAttributes<CountAdjustment>,
  InferCreationAttributes<CountAdjustment>
> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  declare customerId: string;
  declare ownerId: string;
  declare delta: number;
  declare reason: string;
  declare createdAt: CreationOptional<Date>;
}

CountAdjustment.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    customerId: { type: DataTypes.UUID, allowNull: false },
    ownerId: { type: DataTypes.UUID, allowNull: false },
    delta: { type: DataTypes.INTEGER, allowNull: false },
    reason: { type: DataTypes.STRING, allowNull: false },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'count_adjustments', updatedAt: false },
);
