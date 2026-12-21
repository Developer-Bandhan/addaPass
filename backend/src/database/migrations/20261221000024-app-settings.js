// Rules the admin changes in the admin panel (Settings), and a log of sent login codes, so the
// admin sees how many SMS went out and for which shop. Before this, the rules were fixed in the
// code, and the daily SMS limit came from OTP_DAILY_LIMIT: its value is the starting value here.
module.exports = {
  up: (queryInterface) => {
    const smsPerDay = Math.max(1, Math.min(10000, Number(process.env.OTP_DAILY_LIMIT) || 300));
    return queryInterface.sequelize.query(`
      CREATE TABLE app_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        otp_wrong_tries INTEGER NOT NULL,
        sms_per_phone_day INTEGER NOT NULL,
        sms_per_day INTEGER NOT NULL,
        owner_login_days INTEGER NOT NULL,
        customer_login_days INTEGER NOT NULL,
        owner_lock_minutes INTEGER NOT NULL,
        offer_inbox_days INTEGER NOT NULL
      );
      INSERT INTO app_settings VALUES (1, 3, 10, ${smsPerDay}, 30, 365, 5, 30);

      CREATE TABLE otp_sends (
        id BIGSERIAL PRIMARY KEY,
        phone VARCHAR(10) NOT NULL,
        purpose VARCHAR(10) NOT NULL CHECK (purpose IN ('owner', 'customer')),
        shop_id UUID REFERENCES shops(id) ON DELETE SET NULL,
        is_sms BOOLEAN NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX otp_sends_created_at ON otp_sends (created_at);
    `);
  },

  down: (queryInterface) =>
    queryInterface.sequelize.query('DROP TABLE otp_sends; DROP TABLE app_settings;'),
};
