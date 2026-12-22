module.exports = {
  up: (queryInterface) => queryInterface.sequelize.query(`
    CREATE TABLE page_analytics (
      day DATE NOT NULL,
      page VARCHAR(64) NOT NULL,
      source VARCHAR(24) NOT NULL,
      browser_id VARCHAR(32) NOT NULL,
      views INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (day, page, source, browser_id)
    );
  `),
  down: (queryInterface) => queryInterface.dropTable('page_analytics'),
};
