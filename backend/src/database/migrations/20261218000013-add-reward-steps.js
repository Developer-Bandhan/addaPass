// Smaller gifts before the free item: at 5 visits a tea, at 10 a plate of momo, and so on.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      // [{ "visits": 5, "text": "1 Tea" }], fewer visits than visits_required, at most 2
      await run(`ALTER TABLE shops ADD COLUMN extra_rewards JSONB NOT NULL DEFAULT '[]'`);
      // The visits of the last smaller gift taken on this card. 0 again when the card is emptied.
      await run(
        `ALTER TABLE memberships ADD COLUMN last_reward_visits INTEGER NOT NULL DEFAULT 0
           CHECK (last_reward_visits >= 0)`,
      );
      // What the ticket is for. Old tickets have none: they were for the shop's free item.
      await run(`ALTER TABLE redemptions ADD COLUMN reward_text VARCHAR(60)`);
      await run(
        `ALTER TABLE shops DROP CONSTRAINT IF EXISTS shops_visits_required_check,
           ADD CONSTRAINT shops_visits_required_check CHECK (visits_required BETWEEN 2 AND 30)`,
      );
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run(`ALTER TABLE redemptions DROP COLUMN reward_text`);
      await run(`ALTER TABLE memberships DROP COLUMN last_reward_visits`);
      await run(`ALTER TABLE shops DROP COLUMN extra_rewards`);
    }),
};
