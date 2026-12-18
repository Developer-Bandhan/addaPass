const helpers = require('../migration-helpers');

module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const { id, createdAt, ref, tokenHash } = helpers(Sequelize);

      await queryInterface.createTable(
        'admins',
        {
          id,
          // The secret link that makes /admin visible on a device
          gate_key_hash: tokenHash,
          password_hash: { type: Sequelize.STRING(200), allowNull: false },
          totp_secret: { type: Sequelize.STRING(64), allowNull: false },
          // The newest authenticator code that was used. Empty until the app is connected.
          totp_last_step: { type: Sequelize.INTEGER },
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.createTable(
        'admin_sessions',
        {
          id,
          admin_id: ref('admins', { onDelete: 'CASCADE' }),
          token_hash: tokenHash,
          expires_at: { type: Sequelize.DATE, allowNull: false },
          created_at: createdAt,
        },
        { transaction },
      );
      // The admin panel reads the newest visits of all shops together.
      await queryInterface.addIndex('visits', ['created_at'], { transaction });
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex('visits', ['created_at'], { transaction });
      await queryInterface.dropTable('admin_sessions', { transaction });
      await queryInterface.dropTable('admins', { transaction });
    }),
};
