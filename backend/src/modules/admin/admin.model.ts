import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

export class Admin extends Model<InferAttributes<Admin>, InferCreationAttributes<Admin>> {
  declare id: CreationOptional<string>;
  declare gateKeyHash: string;
  declare passwordHash: string;
  declare totpSecret: string;
  /** The newest authenticator code that was used. null until the app is connected. */
  declare totpLastStep: CreationOptional<number | null>;
  declare createdAt: CreationOptional<Date>;
}

Admin.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    gateKeyHash: { type: DataTypes.STRING, allowNull: false },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
    totpSecret: { type: DataTypes.STRING, allowNull: false },
    totpLastStep: DataTypes.INTEGER,
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'admins', updatedAt: false },
);

export class AdminSession extends Model<
  InferAttributes<AdminSession>,
  InferCreationAttributes<AdminSession>
> {
  declare id: CreationOptional<string>;
  declare adminId: string;
  declare tokenHash: string;
  declare expiresAt: Date;
  declare createdAt: CreationOptional<Date>;
}

AdminSession.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    adminId: { type: DataTypes.UUID, allowNull: false },
    tokenHash: { type: DataTypes.STRING, allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'admin_sessions', updatedAt: false },
);
