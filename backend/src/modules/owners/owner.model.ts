import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class Owner extends Model<
  InferAttributes<Owner>,
  InferCreationAttributes<Owner>
> {
  declare id: CreationOptional<string>;
  declare phone: string;
  declare name: string;
  declare createdAt: CreationOptional<Date>;
}

Owner.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    phone: { type: DataTypes.STRING, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'owners', updatedAt: false },
);
