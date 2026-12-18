module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'notifications',
        'customer_id',
        {
          type: Sequelize.UUID,
          references: { model: 'customers', key: 'id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
        },
        { transaction },
      );
      await queryInterface.addColumn(
        'notifications',
        'cursor_customer_id',
        { type: Sequelize.UUID },
        { transaction },
      );
      await queryInterface.addIndex('notifications', ['customer_id'], { transaction });
      // The sender looks for unfinished notifications often, and there are only ever a few.
      await queryInterface.addIndex('notifications', ['created_at'], {
        name: 'notifications_unfinished',
        where: { status: ['pending', 'sending'] },
        transaction,
      });
    }),
  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex('notifications', 'notifications_unfinished', { transaction });
      await queryInterface.removeColumn('notifications', 'cursor_customer_id', { transaction });
      await queryInterface.removeColumn('notifications', 'customer_id', { transaction });
    }),
};
