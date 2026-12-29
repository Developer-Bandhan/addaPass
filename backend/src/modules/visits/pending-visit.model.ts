import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class PendingVisit extends Model<
  InferAttributes<PendingVisit>,
  InferCreationAttributes<PendingVisit>
> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  /** The branch, or null for the first one. */
  declare branchId: CreationOptional<string | null>;
  declare tokenHash: string;
  /** The bill QR that was scanned, in a shop with a smallest bill. */
  declare billQrId: CreationOptional<string | null>;
  declare expiresAt: Date;
  declare usedAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
}

PendingVisit.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    branchId: DataTypes.UUID,
    tokenHash: { type: DataTypes.STRING, allowNull: false },
    billQrId: DataTypes.UUID,
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    usedAt: DataTypes.DATE,
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'pending_visits', updatedAt: false },
);
