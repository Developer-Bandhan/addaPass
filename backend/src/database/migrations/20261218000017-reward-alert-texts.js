// Owners can turn the "2 visits" and "1 visit" reward alerts off, and write their own texts.
// Null: the ready-made texts, all on. See notifications/reward-alerts.service.ts.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query('ALTER TABLE shops ADD COLUMN reward_alerts JSONB'),

  down: (queryInterface) =>
    queryInterface.sequelize.query('ALTER TABLE shops DROP COLUMN reward_alerts'),
};
