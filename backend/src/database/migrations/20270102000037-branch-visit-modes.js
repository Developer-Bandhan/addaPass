// Each branch counts visits its own way (user request, 2027-01-02), and staff answer without the owner's login.
// The first branch keeps its settings on shops. A branch that exists already starts with the changing QR.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(`
      ALTER TABLE branches
        ADD COLUMN visit_mode VARCHAR(10) NOT NULL DEFAULT 'counter' CHECK (visit_mode IN ('counter', 'approve')),
        ADD COLUMN latitude DOUBLE PRECISION,
        ADD COLUMN longitude DOUBLE PRECISION,
        ADD COLUMN visit_radius INTEGER NOT NULL DEFAULT 10 CHECK (visit_radius BETWEEN 1 AND 100),
        ADD CONSTRAINT branches_location_check CHECK (
          (latitude IS NULL) = (longitude IS NULL)
          AND (visit_mode = 'counter' OR latitude IS NOT NULL)
        );

      -- A staff phone was set up with a link. It can accept visits; a counter screen that customers touch cannot.
      ALTER TABLE counter_devices ADD COLUMN is_staff BOOLEAN NOT NULL DEFAULT false;

      -- Who answered: NULL is the owner.
      ALTER TABLE visit_requests
        ADD COLUMN branch_id UUID REFERENCES branches (id) ON DELETE SET NULL,
        ADD COLUMN decided_by_device_id UUID REFERENCES counter_devices (id) ON DELETE SET NULL;
      ALTER TABLE redemptions
        ADD COLUMN given_by_device_id UUID REFERENCES counter_devices (id) ON DELETE SET NULL;

      CREATE TABLE staff_links (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
        branch_id UUID REFERENCES branches (id) ON DELETE CASCADE,
        token_hash VARCHAR(64) NOT NULL UNIQUE,
        replace_id UUID REFERENCES counter_devices (id) ON DELETE SET NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        used_at TIMESTAMPTZ
      );
      CREATE INDEX staff_links_shop_id ON staff_links (shop_id);
    `),

  down: (queryInterface) =>
    queryInterface.sequelize.query(`
      DROP TABLE staff_links;
      ALTER TABLE redemptions DROP COLUMN given_by_device_id;
      ALTER TABLE visit_requests DROP COLUMN branch_id, DROP COLUMN decided_by_device_id;
      ALTER TABLE counter_devices DROP COLUMN is_staff;
      ALTER TABLE branches
        DROP CONSTRAINT branches_location_check,
        DROP COLUMN visit_mode,
        DROP COLUMN latitude,
        DROP COLUMN longitude,
        DROP COLUMN visit_radius;
    `),
};
