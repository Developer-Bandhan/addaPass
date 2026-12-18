const helpers = require('../migration-helpers');

module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const { id, createdAt, ref } = helpers(Sequelize);

      await queryInterface.createTable(
        'redemptions',
        {
          id,
          shop_id: ref('shops'),
          customer_id: ref('customers'),
          status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'active' },
          created_at: createdAt,
          expires_at: { type: Sequelize.DATE, allowNull: false },
        },
        { transaction },
      );
      await queryInterface.addIndex('redemptions', ['shop_id', 'created_at'], { transaction });
      await queryInterface.addIndex('redemptions', ['customer_id'], { transaction });
      await queryInterface.sequelize.query(
        `ALTER TABLE redemptions
           ADD CONSTRAINT redemptions_status_check CHECK (status IN ('active', 'expired'))`,
        { transaction },
      );
    }),

  down: (queryInterface) => queryInterface.dropTable('redemptions'),
};
