// Table layout required by rate-limiter-flexible.
module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.createTable('rate_limits', {
      key: { type: Sequelize.STRING(255), primaryKey: true, allowNull: false },
      points: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      expire: { type: Sequelize.BIGINT },
    }),
  down: (queryInterface) => queryInterface.dropTable('rate_limits'),
};
