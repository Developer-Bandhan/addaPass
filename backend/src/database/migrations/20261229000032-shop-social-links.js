// Links to the shop's social pages, like { "instagram": "https://…", "facebook": "https://…" }.
// The customer's card shows a button for each.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query("ALTER TABLE shops ADD COLUMN social_links JSONB NOT NULL DEFAULT '{}'"),

  down: (queryInterface) =>
    queryInterface.sequelize.query('ALTER TABLE shops DROP COLUMN social_links'),
};
