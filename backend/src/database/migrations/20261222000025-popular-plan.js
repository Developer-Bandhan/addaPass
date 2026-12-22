// The admin marks one plan as "Most popular" (user request, 2026-12-22). The website shows it in the dark card
// with a badge, and the owner's plan page picks it first. At most one plan is popular: the partial unique index
// refuses a second one, and the server turns the old one off when another is marked.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE plans ADD COLUMN is_popular BOOLEAN NOT NULL DEFAULT false;
      CREATE UNIQUE INDEX plans_one_popular ON plans (is_popular) WHERE is_popular;
    `),
  down: (queryInterface) =>
    queryInterface.sequelize.query(`
      DROP INDEX plans_one_popular;
      ALTER TABLE plans DROP COLUMN is_popular;
    `),
};
