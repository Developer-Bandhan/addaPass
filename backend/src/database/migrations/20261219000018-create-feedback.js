// Feedback from owners and customers: bugs, ideas and anything else. The admin reads it and
// can turn the feedback button off for everyone.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run(`CREATE TABLE feedback (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        kind VARCHAR(10) NOT NULL CHECK (kind IN ('bug', 'idea', 'other')),
        message VARCHAR(1000) NOT NULL,
        from_role VARCHAR(10) NOT NULL CHECK (from_role IN ('owner', 'customer')),
        owner_id UUID REFERENCES owners (id) ON DELETE SET NULL ON UPDATE CASCADE,
        customer_id UUID REFERENCES customers (id) ON DELETE SET NULL ON UPDATE CASCADE,
        page VARCHAR(200),
        device VARCHAR(300),
        is_done BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
      await run('CREATE INDEX feedback_created_at ON feedback (created_at DESC)');
      await run(`CREATE TABLE feedback_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        is_on BOOLEAN NOT NULL DEFAULT true
      )`);
      await run('INSERT INTO feedback_settings (id, is_on) VALUES (1, true)');
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('DROP TABLE feedback_settings');
      await run('DROP TABLE feedback');
    }),
};
