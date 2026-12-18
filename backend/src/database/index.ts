import pg from 'pg';
import { Sequelize } from 'sequelize';
import { env } from '../config/env';

/** The only Sequelize instance in the app. Every model and transaction uses it. */
export const sequelize = new Sequelize(env.database.url, {
  dialect: 'postgres',
  dialectModule: pg,
  dialectOptions: {
    connectionTimeoutMillis: 5_000,
    ...(env.database.ssl ? { ssl: { require: true } } : {}),
  },
  pool: { max: env.database.poolMax, min: 0, acquire: 10_000, idle: 10_000 },
  define: { underscored: true },
  logging: false,
});
