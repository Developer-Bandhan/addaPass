// Login codes sent by SMS. One code per phone number at a time: a new one replaces the old.
// Only a hash of the code is kept. otp_settings: the admin's switch between the fixed test code
// and real SMS. It starts on the test code, so nothing changes until the admin turns SMS on.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run(`CREATE TABLE otp_codes (
        phone VARCHAR(10) PRIMARY KEY,
        code_hash VARCHAR(64) NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        wrong_tries INTEGER NOT NULL DEFAULT 0 CHECK (wrong_tries >= 0),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
      await run(`CREATE TABLE otp_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        use_test_code BOOLEAN NOT NULL DEFAULT true
      )`);
      await run('INSERT INTO otp_settings (id, use_test_code) VALUES (1, true)');
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('DROP TABLE otp_settings');
      await run('DROP TABLE otp_codes');
    }),
};
