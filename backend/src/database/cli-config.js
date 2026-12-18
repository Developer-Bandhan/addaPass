// Connection settings for sequelize-cli. The app itself uses database/index.ts.
require('dotenv').config({
  path: require('path').resolve(__dirname, '..', '..', '.env'),
  quiet: true,
});

const dialectOptions = process.env.DATABASE_SSL === 'true' ? { ssl: { require: true } } : {};

const settings = (variable) => ({
  use_env_variable: variable,
  dialect: 'postgres',
  dialectOptions,
});

module.exports = {
  development: settings('DATABASE_URL'),
  test: settings('TEST_DATABASE_URL'),
  production: settings('DATABASE_URL'),
};
