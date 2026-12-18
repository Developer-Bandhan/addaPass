const helpers = require('../migration-helpers');

module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const { id, createdAt, ref, counter } = helpers(Sequelize);

      await queryInterface.createTable(
        'notifications',
        {
          id,
          shop_id: ref('shops'),
          title: { type: Sequelize.STRING(100), allowNull: false },
          body: { type: Sequelize.STRING(500), allowNull: false },
          image_url: { type: Sequelize.STRING(500) },
          // all | inactive | one_away | member (automatic, to a single customer)
          audience: { type: Sequelize.STRING(20), allowNull: false },
          audience_days: { type: Sequelize.INTEGER },
          is_automatic: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
          status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'pending' },
          sent_count: counter,
          opened_count: counter,
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('notifications', ['shop_id', 'created_at'], { transaction });
      await queryInterface.sequelize.query(
        `ALTER TABLE notifications
           ADD CONSTRAINT notifications_audience_check
             CHECK (audience IN ('all', 'inactive', 'one_away', 'member')),
           ADD CONSTRAINT notifications_status_check
             CHECK (status IN ('pending', 'sending', 'sent', 'failed'))`,
        { transaction },
      );

      await queryInterface.createTable(
        'notification_opens',
        {
          id,
          notification_id: ref('notifications', { onDelete: 'CASCADE' }),
          customer_id: ref('customers', { onDelete: 'CASCADE' }),
          opened_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('notification_opens', ['notification_id', 'customer_id'], {
        unique: true,
        transaction,
      });
      await queryInterface.addIndex('notification_opens', ['customer_id', 'opened_at'], {
        transaction,
      });

      await queryInterface.createTable(
        'push_subscriptions',
        {
          id,
          customer_device_id: ref('customer_devices', { onDelete: 'CASCADE' }),
          endpoint: { type: Sequelize.TEXT, allowNull: false, unique: true },
          p256dh: { type: Sequelize.STRING(255), allowNull: false },
          auth: { type: Sequelize.STRING(255), allowNull: false },
          enabled: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('push_subscriptions', ['customer_device_id'], { transaction });
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('push_subscriptions', { transaction });
      await queryInterface.dropTable('notification_opens', { transaction });
      await queryInterface.dropTable('notifications', { transaction });
    }),
};
