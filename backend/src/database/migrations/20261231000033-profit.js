// For the Profit page of the admin panel: what each SMS cost, money put into the SMS wallet and
// other costs. SMS sent before this get OTP Flow's price for small deposits, ₹0.70.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('ALTER TABLE otp_sends ADD COLUMN cost NUMERIC(8, 4) CHECK (cost >= 0)');
      await run('UPDATE otp_sends SET cost = 0.70 WHERE is_sms');
      // The wallet as last seen: when it is suddenly higher, money was added.
      await run(`ALTER TABLE otp_settings
        ADD COLUMN wallet_balance NUMERIC(12, 4),
        ADD COLUMN wallet_seen_at TIMESTAMPTZ`);
      await run(`CREATE TABLE expenses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        kind VARCHAR(10) NOT NULL CHECK (kind IN ('recharge', 'other')),
        amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
        spent_on DATE NOT NULL,
        note VARCHAR(200),
        is_automatic BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
      await run('CREATE INDEX expenses_spent_on ON expenses (spent_on)');
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('DROP TABLE expenses');
      await run('ALTER TABLE otp_settings DROP COLUMN wallet_balance, DROP COLUMN wallet_seen_at');
      await run('ALTER TABLE otp_sends DROP COLUMN cost');
    }),
};
