const helpers = require('../migration-helpers');

module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const { id, createdAt, ref, counter, tokenHash } = helpers(Sequelize);

      await queryInterface.createTable(
        'memberships',
        {
          id,
          shop_id: ref('shops'),
          customer_id: ref('customers'),
          current_count: counter,
          total_visits: counter,
          total_redeemed: counter,
          last_visit_at: { type: Sequelize.DATE },
          joined_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('memberships', ['shop_id', 'customer_id'], {
        unique: true,
        transaction,
      });
      await queryInterface.addIndex('memberships', ['shop_id', 'last_visit_at'], { transaction });
      await queryInterface.addIndex('memberships', ['customer_id'], { transaction });
      await queryInterface.sequelize.query(
        `ALTER TABLE memberships ADD CONSTRAINT memberships_counts_check
           CHECK (current_count >= 0 AND total_visits >= 0 AND total_redeemed >= 0)`,
        { transaction },
      );

      await queryInterface.createTable(
        'visits',
        {
          id,
          shop_id: ref('shops'),
          customer_id: ref('customers'),
          notification_id: ref('notifications', { onDelete: 'SET NULL', allowNull: true }),
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('visits', ['shop_id', 'created_at'], { transaction });
      await queryInterface.addIndex('visits', ['customer_id'], { transaction });
      await queryInterface.addIndex('visits', ['notification_id'], { transaction });

      await queryInterface.createTable(
        'pending_visits',
        {
          id,
          shop_id: ref('shops', { onDelete: 'CASCADE' }),
          token_hash: tokenHash,
          expires_at: { type: Sequelize.DATE, allowNull: false },
          used_at: { type: Sequelize.DATE },
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('pending_visits', ['expires_at'], { transaction });

      await queryInterface.createTable(
        'count_adjustments',
        {
          id,
          shop_id: ref('shops'),
          customer_id: ref('customers'),
          owner_id: ref('owners'),
          delta: { type: Sequelize.INTEGER, allowNull: false },
          reason: { type: Sequelize.STRING(200), allowNull: false },
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('count_adjustments', ['shop_id', 'customer_id'], {
        transaction,
      });
      await queryInterface.sequelize.query(
        `ALTER TABLE count_adjustments
           ADD CONSTRAINT count_adjustments_delta_check CHECK (delta IN (-1, 1))`,
        { transaction },
      );
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('count_adjustments', { transaction });
      await queryInterface.dropTable('pending_visits', { transaction });
      await queryInterface.dropTable('visits', { transaction });
      await queryInterface.dropTable('memberships', { transaction });
    }),
};
