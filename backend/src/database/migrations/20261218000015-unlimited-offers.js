// The admin can turn the offer limits off: for all shops, or for one shop.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('ALTER TABLE offer_settings ADD COLUMN unlimited BOOLEAN NOT NULL DEFAULT false');
      await run('ALTER TABLE shops ADD COLUMN offers_unlimited BOOLEAN NOT NULL DEFAULT false');
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('ALTER TABLE shops DROP COLUMN offers_unlimited');
      await run('ALTER TABLE offer_settings DROP COLUMN unlimited');
    }),
};
