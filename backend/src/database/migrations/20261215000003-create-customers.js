const helpers = require('../migration-helpers');

module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const { id, createdAt, ref, tokenHash } = helpers(Sequelize);

      await queryInterface.createTable(
        'customers',
        {
          id,
          phone: { type: Sequelize.STRING(10), allowNull: false, unique: true },
          name: { type: Sequelize.STRING(100), allowNull: false },
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE customers ADD CONSTRAINT customers_phone_check CHECK (phone ~ '^[6-9][0-9]{9}$')`,
        { transaction },
      );

      await queryInterface.createTable(
        'customer_devices',
        {
          id,
          customer_id: ref('customers', { onDelete: 'CASCADE' }),
          session_token_hash: tokenHash,
          user_agent: { type: Sequelize.STRING(500) },
          last_seen_at: { type: Sequelize.DATE },
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('customer_devices', ['customer_id'], { transaction });
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('customer_devices', { transaction });
      await queryInterface.dropTable('customers', { transaction });
    }),
};
