// shops.visit_radius: how many metres from the shop a customer may be to send a visit with the printed QR.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE shops
        ADD COLUMN visit_radius INTEGER NOT NULL DEFAULT 10 CHECK (visit_radius BETWEEN 1 AND 100);
    `),

  down: (queryInterface) =>
    queryInterface.sequelize.query('ALTER TABLE shops DROP COLUMN visit_radius;'),
};
