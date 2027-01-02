import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

/** A waiting request has no time limit. */
export type VisitRequestStatus = 'waiting' | 'accepted' | 'rejected';

/** A scan of the printed QR that the shop has to accept before it counts. */
export class VisitRequest extends Model<
  InferAttributes<VisitRequest>,
  InferCreationAttributes<VisitRequest>
> {
  declare id: CreationOptional<string>;
  declare shopId: string;
  /** Where the customer was, or null for the first branch. */
  declare branchId: CreationOptional<string | null>;
  declare customerId: string;
  declare status: CreationOptional<VisitRequestStatus>;
  declare decidedAt: CreationOptional<Date | null>;
  /** The staff phone that answered, or null for the owner. */
  declare decidedByDeviceId: CreationOptional<string | null>;
  /** The time of the scan. An accepted visit counts from here. */
  declare createdAt: CreationOptional<Date>;
}

VisitRequest.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    shopId: { type: DataTypes.UUID, allowNull: false },
    branchId: DataTypes.UUID,
    customerId: { type: DataTypes.UUID, allowNull: false },
    status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'waiting' },
    decidedAt: DataTypes.DATE,
    decidedByDeviceId: DataTypes.UUID,
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'visit_requests', updatedAt: false },
);
