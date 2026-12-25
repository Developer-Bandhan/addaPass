// The owner's own words and photo on the wall poster: { design, texts, photoUrl, photoX, photoSize }.
// Null: the ready-made poster. A text that is missing in `texts` is ready-made too.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query('ALTER TABLE shops ADD COLUMN poster JSONB'),

  down: (queryInterface) => queryInterface.sequelize.query('ALTER TABLE shops DROP COLUMN poster'),
};
