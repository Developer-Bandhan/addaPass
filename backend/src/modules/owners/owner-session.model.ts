import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class OwnerSession extends Model<
  InferAttributes<OwnerSession>,
  InferCreationAttributes<OwnerSession>
> {
  declare id: CreationOptional<string>;
  declare ownerId: string;
  declare tokenHash: string;
  declare expiresAt: Date;
  /** The passkey that unlocks this login. Null: the app lock is off on this phone. */
  declare lockPasskeyId: CreationOptional<string | null>;
  /** With the lock on, the app stays open until this time. */
  declare unlockedUntil: CreationOptional<Date | null>;
  /** The last unlock or setup challenge sent to the phone, used once. */
  declare lockChallenge: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
}

OwnerSession.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    ownerId: { type: DataTypes.UUID, allowNull: false },
    tokenHash: { type: DataTypes.STRING, allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    lockPasskeyId: { type: DataTypes.UUID, allowNull: true },
    unlockedUntil: { type: DataTypes.DATE, allowNull: true },
    lockChallenge: { type: DataTypes.STRING, allowNull: true },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'owner_sessions', updatedAt: false },
);
