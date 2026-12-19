import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../../database';

/** The login code last sent to a phone. Only its hash is kept. */
export class OtpCode extends Model<InferAttributes<OtpCode>, InferCreationAttributes<OtpCode>> {
  declare phone: string;
  declare codeHash: string;
  declare expiresAt: Date;
  declare wrongTries: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
}

OtpCode.init(
  {
    phone: { type: DataTypes.STRING(10), primaryKey: true },
    codeHash: { type: DataTypes.STRING(64), allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    wrongTries: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'otp_codes', updatedAt: false },
);

/** The admin's switch. One row. On: the fixed test code works and no SMS is sent. */
export class OtpSettings extends Model<
  InferAttributes<OtpSettings>,
  InferCreationAttributes<OtpSettings>
> {
  declare id: number;
  declare useTestCode: boolean;
}

OtpSettings.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    useTestCode: { type: DataTypes.BOOLEAN, allowNull: false },
  },
  { sequelize, tableName: 'otp_settings', timestamps: false },
);
