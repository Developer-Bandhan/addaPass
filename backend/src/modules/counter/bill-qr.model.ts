import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

/** A QR for one bill, in shops with a smallest bill. See bill-qr.service.ts. */
export class BillQr extends Model<InferAttributes<BillQr>, InferCreationAttributes<BillQr>> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  /** The branch, or null for the first one. */
  declare branchId: CreationOptional<string | null>;
  declare tokenHash: string;
  declare expiresAt: Date;
  /** The hash of the phone that scanned it first. Nobody else can use it. */
  declare claimedBy: CreationOptional<string | null>;
  /** When its one visit was taken. */
  declare usedAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
}

BillQr.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    branchId: DataTypes.UUID,
    tokenHash: { type: DataTypes.STRING, allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    claimedBy: DataTypes.STRING,
    usedAt: DataTypes.DATE,
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'bill_qrs', updatedAt: false },
);
