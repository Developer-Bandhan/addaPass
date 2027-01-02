import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { DEFAULT_VISIT_RADIUS } from '../../config/constants';
import { sequelize } from '../../database';
import type { VisitMode } from '../shops/shop.model';

/**
 * Another branch of a shop. The first one ("main") has no row: its name is shop.mainBranchName, and
 * branchId null means it everywhere. All branches share one card, reward and customer list.
 */
export class Branch extends Model<InferAttributes<Branch>, InferCreationAttributes<Branch>> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  declare name: string;
  declare address: CreationOptional<string | null>;
  /** How this branch counts visits, its place and the distance, like the same fields of Shop. */
  declare visitMode: CreationOptional<VisitMode>;
  declare latitude: CreationOptional<number | null>;
  declare longitude: CreationOptional<number | null>;
  declare visitRadius: CreationOptional<number>;
  /** Closed: no counter can run there. Its visits stay in the reports. */
  declare closedAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
}

Branch.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    address: DataTypes.STRING,
    visitMode: { type: DataTypes.STRING, allowNull: false, defaultValue: 'counter' },
    latitude: DataTypes.DOUBLE,
    longitude: DataTypes.DOUBLE,
    visitRadius: { type: DataTypes.INTEGER, allowNull: false, defaultValue: DEFAULT_VISIT_RADIUS },
    closedAt: DataTypes.DATE,
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'branches', updatedAt: false },
);
