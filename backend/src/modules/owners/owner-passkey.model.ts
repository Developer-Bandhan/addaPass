import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

/** A fingerprint / Face ID key on an owner's phone. Only its public key is stored here. */
export class OwnerPasskey extends Model<
  InferAttributes<OwnerPasskey>,
  InferCreationAttributes<OwnerPasskey>
> {
  declare id: CreationOptional<string>;
  declare ownerId: string;
  /** base64url, as the browser gives it */
  declare credentialId: string;
  /** base64url */
  declare publicKey: string;
  declare counter: number;
  declare transports: string[];
  declare createdAt: CreationOptional<Date>;
  declare lastUsedAt: Date | null;
}

OwnerPasskey.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    ownerId: { type: DataTypes.UUID, allowNull: false },
    credentialId: { type: DataTypes.STRING(1024), allowNull: false },
    publicKey: { type: DataTypes.TEXT, allowNull: false },
    // BIGINT comes back from pg as a string.
    counter: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
      get() {
        return Number(this.getDataValue('counter'));
      },
    },
    transports: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    createdAt: DataTypes.DATE,
    lastUsedAt: { type: DataTypes.DATE, allowNull: true },
  },
  { sequelize, tableName: 'owner_passkeys', updatedAt: false },
);
