// An offer can be only for some plans (user request, 2026-12-22): a 100% code for the 1 month plan must not
// give 3 months free. plan_ids NULL: every plan, as before. A list: only those plans. A deleted plan stays in
// the list and matches nothing, so an offer never reaches more plans than the admin chose.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE discounts ADD COLUMN plan_ids UUID[];
      ALTER TABLE discounts ADD CONSTRAINT discounts_plan_ids_not_empty
        CHECK (plan_ids IS NULL OR cardinality(plan_ids) > 0);
    `),
  down: (queryInterface) =>
    queryInterface.sequelize.query('ALTER TABLE discounts DROP COLUMN plan_ids'),
};
