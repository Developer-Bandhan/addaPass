// Branches of one shop, and how many branches and counter phones a plan allows (user request, 2026-12-28).
// branch_id NULL everywhere means the shop's first branch ("main"), so nothing old has to change.
module.exports = {
  up: (queryInterface) =>
    queryInterface.sequelize.query(`
      CREATE TABLE branches (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
        name VARCHAR(60) NOT NULL,
        address VARCHAR(200),
        closed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL
      );
      CREATE INDEX branches_shop_id ON branches (shop_id);
      ALTER TABLE counter_devices ADD COLUMN branch_id UUID REFERENCES branches (id) ON DELETE CASCADE;
      ALTER TABLE bill_qrs ADD COLUMN branch_id UUID REFERENCES branches (id) ON DELETE CASCADE;
      ALTER TABLE pending_visits ADD COLUMN branch_id UUID REFERENCES branches (id) ON DELETE CASCADE;
      ALTER TABLE visits ADD COLUMN branch_id UUID REFERENCES branches (id) ON DELETE SET NULL;
      ALTER TABLE redemptions ADD COLUMN branch_id UUID REFERENCES branches (id) ON DELETE SET NULL;

      ALTER TABLE plans ADD COLUMN branches INTEGER NOT NULL DEFAULT 1 CHECK (branches > 0);
      ALTER TABLE plans ADD COLUMN counters INTEGER NOT NULL DEFAULT 1 CHECK (counters > 0);
      -- One "most popular" plan for each number of branches: the website shows one number at a time.
      DROP INDEX plans_one_popular;
      CREATE UNIQUE INDEX plans_one_popular ON plans (branches) WHERE is_popular;

      ALTER TABLE billing_settings ADD COLUMN trial_branches INTEGER NOT NULL DEFAULT 3;
      ALTER TABLE billing_settings ADD COLUMN trial_counters INTEGER NOT NULL DEFAULT 3;

      ALTER TABLE payments ADD COLUMN branches INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE payments ADD COLUMN counters INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE payments ADD COLUMN branches_before INTEGER;
      ALTER TABLE payments ADD COLUMN counters_before INTEGER;

      ALTER TABLE shops ADD COLUMN main_branch_name VARCHAR(60);
      ALTER TABLE shops ADD COLUMN main_branch_closed_at TIMESTAMPTZ;
      ALTER TABLE shops ADD COLUMN max_branches INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE shops ADD COLUMN max_counters INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE shops ADD COLUMN extra_counters INTEGER NOT NULL DEFAULT 0;
      -- Shops in their free days get the trial's limits. A shop that already runs more counter
      -- phones than its plan has now keeps them until it buys a plan again.
      UPDATE shops SET max_branches = 3, max_counters = 3 WHERE is_trial;
      UPDATE shops s SET max_counters = d.phones
      FROM (SELECT shop_id, count(*)::int AS phones FROM counter_devices
            WHERE revoked_at IS NULL GROUP BY shop_id) d
      WHERE d.shop_id = s.id AND d.phones > s.max_counters;

      -- The new price list. The admin can change all of it later.
      UPDATE plans SET is_active = false, is_popular = false WHERE months = 2 AND branches = 1;
      INSERT INTO plans (id, months, price, branches, counters, is_active, is_popular, created_at)
      SELECT gen_random_uuid(), n.months, n.price, n.branches, n.branches, true, n.branches > 1 AND n.months = 3, now()
      FROM (VALUES (3, 269, 1), (6, 499, 1), (1, 249, 3), (3, 679, 3), (6, 1249, 3), (1, 399, 5), (3, 1079, 5), (6, 1999, 5))
        AS n (months, price, branches)
      WHERE NOT EXISTS (SELECT 1 FROM plans p WHERE p.months = n.months AND p.branches = n.branches);
    `),

  down: (queryInterface) =>
    queryInterface.sequelize.query(`
      DELETE FROM plans WHERE branches > 1;
      DROP INDEX plans_one_popular;
      ALTER TABLE plans DROP COLUMN branches, DROP COLUMN counters;
      CREATE UNIQUE INDEX plans_one_popular ON plans (is_popular) WHERE is_popular;
      ALTER TABLE billing_settings DROP COLUMN trial_branches, DROP COLUMN trial_counters;
      ALTER TABLE payments DROP COLUMN branches, DROP COLUMN counters,
        DROP COLUMN branches_before, DROP COLUMN counters_before;
      ALTER TABLE shops DROP COLUMN main_branch_name,
        DROP COLUMN main_branch_closed_at, DROP COLUMN max_branches,
        DROP COLUMN max_counters, DROP COLUMN extra_counters;
      ALTER TABLE redemptions DROP COLUMN branch_id;
      ALTER TABLE visits DROP COLUMN branch_id;
      ALTER TABLE pending_visits DROP COLUMN branch_id;
      ALTER TABLE bill_qrs DROP COLUMN branch_id;
      ALTER TABLE counter_devices DROP COLUMN branch_id;
      DROP TABLE branches;
    `),
};
