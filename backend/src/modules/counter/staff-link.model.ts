import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

/** A link the owner made to set up one staff phone. It works once and for a short time. */
export class StaffLink extends Model<InferAttributes<StaffLink>, InferCreationAttributes<StaffLink>> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  /** The branch, or null for the first one. */
  declare branchId: string | null;
  declare tokenHash: string;
  /** The phone that stops when this link is used, because the plan allows no more. */
  declare replaceId: string | null;
  declare expiresAt: Date;
  declare usedAt: CreationOptional<Date | null>;
}

StaffLink.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    branchId: DataTypes.UUID,
    tokenHash: { type: DataTypes.STRING, allowNull: false },
    replaceId: DataTypes.UUID,
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    usedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'staff_links', timestamps: false },
);
