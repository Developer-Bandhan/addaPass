// A second way to count visits: a printed QR that never changes. The customer must be at the shop
// (location) and the shop accepts each visit. shops.visit_mode says which way a shop uses.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run(
        `ALTER TABLE shops
           ADD COLUMN visit_mode VARCHAR(10) NOT NULL DEFAULT 'counter',
           ADD COLUMN latitude DOUBLE PRECISION,
           ADD COLUMN longitude DOUBLE PRECISION,
           ADD CONSTRAINT shops_visit_mode_check CHECK (visit_mode IN ('counter', 'approve')),
           ADD CONSTRAINT shops_location_check CHECK (
             (latitude IS NULL) = (longitude IS NULL)
             AND (visit_mode = 'counter' OR latitude IS NOT NULL)
           )`,
      );
      await run(
        `CREATE TABLE visit_requests (
           id UUID PRIMARY KEY,
           shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
           customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
           status VARCHAR(10) NOT NULL DEFAULT 'waiting'
             CHECK (status IN ('waiting', 'accepted', 'rejected')),
           created_at TIMESTAMPTZ NOT NULL,
           decided_at TIMESTAMPTZ
         )`,
      );
      // One waiting request per customer and shop.
      await run(
        `CREATE UNIQUE INDEX visit_requests_one_waiting
           ON visit_requests (shop_id, customer_id) WHERE status = 'waiting'`,
      );
      await run(
        `CREATE INDEX visit_requests_latest ON visit_requests (customer_id, shop_id, created_at)`,
      );
      // 'list': given from the owner's list of free items.
      await run(
        `ALTER TABLE redemptions
           DROP CONSTRAINT redemptions_given_check,
           ADD CONSTRAINT redemptions_given_check CHECK (
             (status = 'given') = (given_at IS NOT NULL AND given_mode IS NOT NULL)
             AND given_mode IN ('scan', 'tap', 'list')
           )`,
      );
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run(`UPDATE redemptions SET given_mode = 'scan' WHERE given_mode = 'list'`);
      await run(
        `ALTER TABLE redemptions
           DROP CONSTRAINT redemptions_given_check,
           ADD CONSTRAINT redemptions_given_check CHECK (
             (status = 'given') = (given_at IS NOT NULL AND given_mode IS NOT NULL)
             AND given_mode IN ('scan', 'tap')
           )`,
      );
      await run('DROP TABLE visit_requests');
      await run(
        `ALTER TABLE shops
           DROP CONSTRAINT shops_location_check,
           DROP CONSTRAINT shops_visit_mode_check,
           DROP COLUMN visit_mode,
           DROP COLUMN latitude,
           DROP COLUMN longitude`,
      );
    }),
};
