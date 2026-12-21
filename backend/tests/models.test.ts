import type { Transaction } from 'sequelize';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { sequelize } from '../src/database';
import { setupAssociations } from '../src/database/associations';
import { Customer } from '../src/modules/customers/customer.model';
import { Owner } from '../src/modules/owners/owner.model';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { clearDatabase } from './helpers';

setupAssociations();
beforeAll(clearDatabase);
afterAll(() => sequelize.close());

describe('models match the migrated tables', () => {
  test('all 20 models are registered', () => {
    expect(Object.keys(sequelize.models)).toHaveLength(20); // helpers.ts also loads the settings and billing models
  });

  test.each(Object.values(sequelize.models).map((m) => [m.name, m] as const))(
    '%s',
    async (_name, model) => {
      const table = await sequelize.getQueryInterface().describeTable(model.getTableName());
      const attributes = Object.values(model.getAttributes());
      expect(attributes.map((a) => a.field).sort()).toEqual(Object.keys(table).sort());
      for (const a of attributes) {
        if (a.allowNull === false) expect(table[a.field!]!.allowNull, a.field).toBe(false);
      }
    },
  );
});

/** Runs work in a transaction that is always rolled back. */
async function rolledBack(work: (t: Transaction) => Promise<void>) {
  const transaction = await sequelize.transaction();
  try {
    await work(transaction);
  } finally {
    await transaction.rollback();
  }
}

describe('database rules', () => {
  test.each(['5123456789', '987654321', '98765abcde'])('rejects phone %s', async (phone) => {
    await rolledBack(async (transaction) => {
      await expect(Customer.create({ phone, name: 'Test' }, { transaction })).rejects.toThrow(
        'customers_phone_check',
      );
    });
  });

  test('a customer can join a shop only once, and associations load', async () => {
    await rolledBack(async (transaction) => {
      const owner = await Owner.create({ phone: '9811111111', name: 'O' }, { transaction });
      const customer = await Customer.create({ phone: '9822222222', name: 'C' }, { transaction });
      const shop = await Shop.create(
        { ownerId: owner.id, name: 'S', rewardText: 'Tea', qrSecret: 'x' },
        { transaction },
      );
      expect(shop.visitsRequired).toBe(5);
      expect(shop.visitGapMinutes).toBe(30);

      const ids = { shopId: shop.id, customerId: customer.id };
      await Membership.create(ids, { transaction });
      const loaded = await Shop.findByPk(shop.id, {
        include: [{ association: 'memberships', include: ['customer'] }, 'owner'],
        transaction,
      });
      expect(loaded?.toJSON()).toMatchObject({
        owner: { name: 'O' },
        memberships: [{ currentCount: 0, customer: { name: 'C' } }],
      });

      await expect(Membership.create(ids, { transaction })).rejects.toMatchObject({
        name: 'SequelizeUniqueConstraintError',
      });
    });
  });
});
