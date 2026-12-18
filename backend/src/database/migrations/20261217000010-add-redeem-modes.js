// A ticket for a free item no longer ends after 5 minutes. It ends when the shop gives the item.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run(
        `ALTER TABLE shops
           ADD COLUMN redeem_mode VARCHAR(10) NOT NULL DEFAULT 'scan',
           ADD CONSTRAINT shops_redeem_mode_check CHECK (redeem_mode IN ('scan', 'tap'))`,
      );
      await run(`UPDATE redemptions SET status = 'expired' WHERE status = 'active' AND expires_at <= now()`);
      await run(
        `ALTER TABLE redemptions
           ALTER COLUMN expires_at DROP NOT NULL,
           ADD COLUMN given_at TIMESTAMPTZ,
           ADD COLUMN given_mode VARCHAR(10),
           DROP CONSTRAINT redemptions_status_check,
           ADD CONSTRAINT redemptions_status_check CHECK (status IN ('active', 'expired', 'given')),
           ADD CONSTRAINT redemptions_given_check CHECK (
             (status = 'given') = (given_at IS NOT NULL AND given_mode IS NOT NULL)
             AND given_mode IN ('scan', 'tap')
           )`,
      );
      await run(`UPDATE redemptions SET expires_at = NULL WHERE status = 'active'`);
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run(
        `ALTER TABLE redemptions
           DROP CONSTRAINT redemptions_given_check,
           DROP CONSTRAINT redemptions_status_check`,
      );
      await run(`UPDATE redemptions SET status = 'expired' WHERE status = 'given'`);
      await run(`UPDATE redemptions SET expires_at = now() + interval '5 minutes' WHERE expires_at IS NULL`);
      await run(
        `ALTER TABLE redemptions
           DROP COLUMN given_at,
           DROP COLUMN given_mode,
           ALTER COLUMN expires_at SET NOT NULL,
           ADD CONSTRAINT redemptions_status_check CHECK (status IN ('active', 'expired'))`,
      );
      await run(`ALTER TABLE shops DROP CONSTRAINT shops_redeem_mode_check, DROP COLUMN redeem_mode`);
    }),
};
