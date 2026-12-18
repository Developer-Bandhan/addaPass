module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `ALTER TABLE shops
           DROP CONSTRAINT shops_visit_gap_check,
           ADD CONSTRAINT shops_visit_gap_check CHECK (visit_gap_minutes BETWEEN 1 AND 1440)`,
        { transaction },
      );
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `ALTER TABLE shops
           DROP CONSTRAINT shops_visit_gap_check,
           ADD CONSTRAINT shops_visit_gap_check CHECK (visit_gap_minutes IN (15, 30, 60, 120, 180))`,
        { transaction },
      );
    }),
};
