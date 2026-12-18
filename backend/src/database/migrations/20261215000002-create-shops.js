const helpers = require('../migration-helpers');

module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const { id, createdAt, ref, tokenHash } = helpers(Sequelize);

      await queryInterface.createTable(
        'shops',
        {
          id,
          owner_id: ref('owners'),
          name: { type: Sequelize.STRING(100), allowNull: false },
          logo_url: { type: Sequelize.STRING(500) },
          phone: { type: Sequelize.STRING(15) },
          maps_url: { type: Sequelize.STRING(1000) },
          reward_text: { type: Sequelize.STRING(100), allowNull: false },
          visits_required: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 5 },
          visit_gap_minutes: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 30 },
          qr_secret: { type: Sequelize.STRING(64), allowNull: false },
          created_at: createdAt,
          updated_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('shops', ['owner_id'], { transaction });
      await queryInterface.sequelize.query(
        `ALTER TABLE shops
           ADD CONSTRAINT shops_visits_required_check CHECK (visits_required BETWEEN 2 AND 20),
           ADD CONSTRAINT shops_visit_gap_check CHECK (visit_gap_minutes IN (15, 30, 60, 120, 180))`,
        { transaction },
      );

      await queryInterface.createTable(
        'counter_devices',
        {
          id,
          shop_id: ref('shops', { onDelete: 'CASCADE' }),
          token_hash: tokenHash,
          name: { type: Sequelize.STRING(100), allowNull: false },
          last_seen_at: { type: Sequelize.DATE },
          revoked_at: { type: Sequelize.DATE },
        },
        { transaction },
      );
      await queryInterface.addIndex('counter_devices', ['shop_id'], { transaction });
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('counter_devices', { transaction });
      await queryInterface.dropTable('shops', { transaction });
    }),
};
