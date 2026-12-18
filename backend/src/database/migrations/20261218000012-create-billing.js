const helpers = require('../migration-helpers');

// Monthly plans that shops pay for. All money is in whole rupees.
module.exports = {
  up: (queryInterface, Sequelize) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const { id, createdAt, ref } = helpers(Sequelize);
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      const number = { type: Sequelize.INTEGER, allowNull: false };
      const yes = { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true };
      const no = { ...yes, defaultValue: false };

      // Shops that exist already start their free trial now.
      await run(
        `ALTER TABLE shops
           ADD COLUMN plan_ends_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '30 days',
           ADD COLUMN is_trial BOOLEAN NOT NULL DEFAULT true`,
      );

      await queryInterface.createTable(
        'billing_settings',
        {
          id: { type: Sequelize.INTEGER, primaryKey: true, allowNull: false },
          trial_days: number,
          grace_days: number,
          support_phone: { type: Sequelize.STRING(10) },
        },
        { transaction },
      );
      await run(`ALTER TABLE billing_settings
        ADD CONSTRAINT billing_settings_one_row CHECK (id = 1),
        ADD CONSTRAINT billing_settings_days CHECK (trial_days >= 0 AND grace_days >= 0)`);
      await run('INSERT INTO billing_settings (id, trial_days, grace_days) VALUES (1, 30, 5)');

      await queryInterface.createTable(
        'plans',
        {
          id,
          months: number,
          price: number,
          old_price: { type: Sequelize.INTEGER },
          label: { type: Sequelize.STRING(30) },
          is_active: yes,
          created_at: createdAt,
        },
        { transaction },
      );
      await run(`ALTER TABLE plans ADD CONSTRAINT plans_check
        CHECK (months > 0 AND price > 0 AND (old_price IS NULL OR old_price > price))`);
      await run('INSERT INTO plans (months, price) VALUES (1, 99)');

      await queryInterface.createTable(
        'discounts',
        {
          id,
          title: { type: Sequelize.STRING(60), allowNull: false },
          // Empty: everyone gets it without typing anything.
          code: { type: Sequelize.STRING(20), unique: true },
          kind: { type: Sequelize.STRING(10), allowNull: false },
          value: number,
          ends_on: { type: Sequelize.DATEONLY },
          max_uses: { type: Sequelize.INTEGER },
          is_first_only: no,
          is_active: yes,
          created_at: createdAt,
        },
        { transaction },
      );
      await run(`ALTER TABLE discounts ADD CONSTRAINT discounts_check CHECK (
        kind IN ('percent', 'rupees') AND value > 0 AND (kind <> 'percent' OR value <= 100)
        AND (max_uses IS NULL OR max_uses > 0) AND code = upper(code))`);

      await queryInterface.createTable(
        'payments',
        {
          id,
          shop_id: ref('shops'),
          months: number,
          // price - discount = amount
          price: number,
          discount: { ...number, defaultValue: 0 },
          amount: number,
          discount_id: ref('discounts', { onDelete: 'SET NULL', allowNull: true }),
          method: { type: Sequelize.STRING(10), allowNull: false },
          status: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'pending' },
          // The number of this payment at the payment gateway
          provider_ref: { type: Sequelize.STRING(100), unique: true },
          note: { type: Sequelize.STRING(200) },
          // The end of the plan before and after this payment, to undo a wrong entry
          ended_before: { type: Sequelize.DATE },
          ends_after: { type: Sequelize.DATE },
          paid_at: { type: Sequelize.DATE },
          created_at: createdAt,
        },
        { transaction },
      );
      await run(`ALTER TABLE payments ADD CONSTRAINT payments_check CHECK (
        months > 0 AND discount >= 0 AND amount >= 0 AND amount = price - discount
        AND method IN ('online', 'cash', 'upi', 'bank')
        AND status IN ('pending', 'paid', 'failed', 'cancelled')
        AND (status <> 'paid' OR paid_at IS NOT NULL))`);
      await queryInterface.addIndex('payments', ['shop_id', 'created_at'], { transaction });
      await queryInterface.addIndex('payments', ['status', 'paid_at'], { transaction });
      await queryInterface.addIndex('payments', ['discount_id'], { transaction });

      // What the admin changed
      await queryInterface.createTable(
        'admin_actions',
        {
          id,
          shop_id: ref('shops', { allowNull: true }),
          text: { type: Sequelize.STRING(300), allowNull: false },
          created_at: createdAt,
        },
        { transaction },
      );
      await queryInterface.addIndex('admin_actions', ['shop_id', 'created_at'], { transaction });
    }),

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      for (const table of ['admin_actions', 'payments', 'discounts', 'plans', 'billing_settings']) {
        await queryInterface.dropTable(table, { transaction });
      }
      await queryInterface.sequelize.query(
        'ALTER TABLE shops DROP COLUMN plan_ends_at, DROP COLUMN is_trial',
        { transaction },
      );
    }),
};
