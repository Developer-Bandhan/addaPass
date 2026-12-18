const helpers = require('../migration-helpers');

module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const { id, createdAt, ref, tokenHash } = helpers(Sequelize);

      await queryInterface.createTable(
        'owners',
        {
          id,
          phone: { type: Sequelize.STRING(10), allowNull: false, unique: true },
          name: { type: Sequelize.STRING(100), allowNull: false },
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE owners ADD CONSTRAINT owners_phone_check CHECK (phone ~ '^[6-9][0-9]{9}$')`,
        { transaction },
      );

      await queryInterface.createTable(
        'owner_sessions',
        {
          id,
          owner_id: ref('owners', { onDelete: 'CASCADE' }),
          token_hash: tokenHash,
          expires_at: { type: Sequelize.DATE, allowNull: false },
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('owner_sessions', ['owner_id'], { transaction });
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('owner_sessions', { transaction });
      await queryInterface.dropTable('owners', { transaction });
    }),
};
