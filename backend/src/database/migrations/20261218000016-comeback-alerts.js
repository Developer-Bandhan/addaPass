// "We miss you" alerts: the owner sets them once, and the app sends one to each customer who
// has not come for that many days. Once per absence: a new visit makes the next one possible.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run(`ALTER TABLE shops
        ADD COLUMN comeback_days INTEGER CHECK (comeback_days BETWEEN 3 AND 90),
        ADD COLUMN comeback_title VARCHAR(50),
        ADD COLUMN comeback_body VARCHAR(200)`);
      // No foreign key: the alert is only looked up while it is being sent.
      await run(`ALTER TABLE memberships
        ADD COLUMN comeback_sent_at TIMESTAMPTZ,
        ADD COLUMN comeback_notification_id UUID`);
      await run(`ALTER TABLE notifications DROP CONSTRAINT notifications_audience_check,
        ADD CONSTRAINT notifications_audience_check
          CHECK (audience IN ('all', 'inactive', 'one_away', 'member', 'comeback'))`);
      await run(
        'CREATE INDEX memberships_comeback_notification_id ON memberships (comeback_notification_id) WHERE comeback_notification_id IS NOT NULL',
      );
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('DROP INDEX memberships_comeback_notification_id');
      await run("DELETE FROM notifications WHERE audience = 'comeback'");
      await run(`ALTER TABLE notifications DROP CONSTRAINT notifications_audience_check,
        ADD CONSTRAINT notifications_audience_check
          CHECK (audience IN ('all', 'inactive', 'one_away', 'member'))`);
      await run(`ALTER TABLE memberships
        DROP COLUMN comeback_notification_id,
        DROP COLUMN comeback_sent_at`);
      await run(`ALTER TABLE shops
        DROP COLUMN comeback_body,
        DROP COLUMN comeback_title,
        DROP COLUMN comeback_days`);
    }),
};
