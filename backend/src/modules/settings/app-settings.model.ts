import { DataTypes, Model, type InferAttributes, type InferCreationAttributes } from 'sequelize';
import { sequelize } from '../../database';

/** Rules the admin sets in the admin panel (Settings). One row. */
export class AppSettings extends Model<InferAttributes<AppSettings>, InferCreationAttributes<AppSettings>> {
  declare id: number;
  declare otpWrongTries: number;
  declare smsPerPhoneDay: number;
  declare smsPerDay: number;
  declare ownerLoginDays: number;
  declare customerLoginDays: number;
  declare ownerLockMinutes: number;
  declare offerInboxDays: number;
}

// A new object each time: Sequelize writes the column name into it.
const whole = () => ({ type: DataTypes.INTEGER, allowNull: false });

AppSettings.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    otpWrongTries: whole(),
    smsPerPhoneDay: whole(),
    smsPerDay: whole(),
    ownerLoginDays: whole(),
    customerLoginDays: whole(),
    ownerLockMinutes: whole(),
    offerInboxDays: whole(),
  },
  { sequelize, tableName: 'app_settings', timestamps: false },
);
