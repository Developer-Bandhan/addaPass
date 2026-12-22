// The admin can turn a shop off (user request, 2026-12-22: someone made a shop that should not be on
// AddaPass). Nothing is deleted: turned_off_at set means the shop is off, null means on.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE shops ADD COLUMN turned_off_at TIMESTAMPTZ;
      ALTER TABLE shops ADD COLUMN turned_off_reason VARCHAR(200);
    `),
  down: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE shops DROP COLUMN turned_off_at;
      ALTER TABLE shops DROP COLUMN turned_off_reason;
    `),
};
