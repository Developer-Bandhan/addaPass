// shops.min_bill: only a bill of this many rupees gives a visit. Null: every scan of the counter QR.
// bill_qrs: a QR the cashier opened for one such bill. claimed_by: the hash of the first phone that
// scanned it, nobody else can use it. used_at: its visit was taken.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE shops ADD COLUMN min_bill INTEGER CHECK (min_bill > 0);
      CREATE TABLE bill_qrs (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
        token_hash VARCHAR(64) NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        claimed_by VARCHAR(64),
        used_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL
      );
      CREATE INDEX bill_qrs_shop_id ON bill_qrs (shop_id);
      CREATE INDEX bill_qrs_expires_at ON bill_qrs (expires_at);
      ALTER TABLE pending_visits ADD COLUMN bill_qr_id UUID REFERENCES bill_qrs (id) ON DELETE CASCADE;
      CREATE INDEX pending_visits_bill_qr_id ON pending_visits (bill_qr_id);
    `),

  down: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE pending_visits DROP COLUMN bill_qr_id;
      DROP TABLE bill_qrs;
      ALTER TABLE shops DROP COLUMN min_bill;
    `),
};
