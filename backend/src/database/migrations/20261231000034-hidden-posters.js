// Wall poster designs that the admin hides from shop owners (user request, 2026-12-31).
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(
      "ALTER TABLE app_settings ADD COLUMN hidden_posters TEXT[] NOT NULL DEFAULT '{}'",
    ),
  down: (queryInterface) =>
    queryInterface.sequelize.query('ALTER TABLE app_settings DROP COLUMN hidden_posters'),
};
