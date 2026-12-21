// A picture of the free item, chosen by the owner. The smaller gifts keep theirs in
// shops.extra_rewards (imageUrl). Null: no picture, the card shows a gift icon.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query('ALTER TABLE shops ADD COLUMN reward_image_url VARCHAR(500)'),

  down: (queryInterface) =>
    queryInterface.sequelize.query('ALTER TABLE shops DROP COLUMN reward_image_url'),
};
