// shops.reward_days: customers must fill the card within this many days of its first visit. Null: no limit.
// shops.reward_days_from: when the owner last changed it. Cards that were already started count from here.
// memberships.card_started_at: the first visit on the card as it is now. Null: the card is empty, or older than this.
// memberships.card_expired_at: when the card before this one ran out. Null: it was filled, or there was none.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE shops
        ADD COLUMN reward_days INTEGER CHECK (reward_days BETWEEN 1 AND 365),
        ADD COLUMN reward_days_from TIMESTAMPTZ;
      ALTER TABLE memberships
        ADD COLUMN card_started_at TIMESTAMPTZ,
        ADD COLUMN card_expired_at TIMESTAMPTZ;
    `),

  down: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE memberships DROP COLUMN card_started_at, DROP COLUMN card_expired_at;
      ALTER TABLE shops DROP COLUMN reward_days, DROP COLUMN reward_days_from;
    `),
};
