import { DataTypes, Model, type InferAttributes, type InferCreationAttributes } from 'sequelize';
import { sequelize } from '../../database';

/** The offer limits for all shops. One row, set by the admin. */
export class OfferSettings extends Model<
  InferAttributes<OfferSettings>,
  InferCreationAttributes<OfferSettings>
> {
  declare id: number;
  /** Offers per 30 days */
  declare perMonth: number;
  /** Offers per day, from midnight in India */
  declare perDay: number;
  /** No limits for any shop. */
  declare unlimited: boolean;
}

OfferSettings.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    perMonth: { type: DataTypes.INTEGER, allowNull: false },
    perDay: { type: DataTypes.INTEGER, allowNull: false },
    unlimited: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { sequelize, tableName: 'offer_settings', timestamps: false },
);
