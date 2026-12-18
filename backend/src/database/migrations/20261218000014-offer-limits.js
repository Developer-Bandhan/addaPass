// Offer limits that the admin sets: per 30 days and per day for all shops, a shop's own limits,
// extra offers for special days, and stopping a shop's offers. Customers can mute one shop.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run(`CREATE TABLE offer_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        per_month INTEGER NOT NULL CHECK (per_month BETWEEN 0 AND 100),
        per_day INTEGER NOT NULL CHECK (per_day BETWEEN 0 AND 10)
      )`);
      await run('INSERT INTO offer_settings (id, per_month, per_day) VALUES (1, 8, 1)');

      // NULL: the limit for all shops.
      await run(`ALTER TABLE shops
        ADD COLUMN offers_per_month INTEGER CHECK (offers_per_month BETWEEN 0 AND 100),
        ADD COLUMN offers_per_day INTEGER CHECK (offers_per_day BETWEEN 0 AND 10),
        ADD COLUMN extra_offers INTEGER NOT NULL DEFAULT 0 CHECK (extra_offers BETWEEN 0 AND 100),
        ADD COLUMN offers_stopped BOOLEAN NOT NULL DEFAULT false`);
      // An extra offer does not count against the limits.
      await run('ALTER TABLE notifications ADD COLUMN is_extra BOOLEAN NOT NULL DEFAULT false');
      await run(
        'ALTER TABLE memberships ADD COLUMN notifications_off BOOLEAN NOT NULL DEFAULT false',
      );
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('ALTER TABLE memberships DROP COLUMN notifications_off');
      await run('ALTER TABLE notifications DROP COLUMN is_extra');
      await run(`ALTER TABLE shops DROP COLUMN offers_per_month, DROP COLUMN offers_per_day,
        DROP COLUMN extra_offers, DROP COLUMN offers_stopped`);
      await run('DROP TABLE offer_settings');
    }),
};
