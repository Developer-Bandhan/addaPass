// Demo data for local development: one owner, one shop, six customers.
const crypto = require('crypto');

const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const SHOP_ID = '22222222-2222-4222-8222-222222222222';
const VISITS_REQUIRED = 5;
const DAY = 24 * 60 * 60 * 1000;

// count = stamps on the current card, redeemed = free items already taken
const CUSTOMERS = [
  { name: 'Rahul Das', phone: '9000000001', count: 1, redeemed: 0, lastVisitDaysAgo: 1 },
  { name: 'Priya Sen', phone: '9000000002', count: 3, redeemed: 1, lastVisitDaysAgo: 2 },
  { name: 'Amit Roy', phone: '9000000003', count: 4, redeemed: 0, lastVisitDaysAgo: 3 }, // one visit away
  { name: 'Sima Ghosh', phone: '9000000004', count: 5, redeemed: 2, lastVisitDaysAgo: 1 }, // reward ready
  { name: 'Bikash Pal', phone: '9000000005', count: 2, redeemed: 0, lastVisitDaysAgo: 20 }, // inactive
  { name: 'Anita Saha', phone: '9000000006', count: 0, redeemed: 1, lastVisitDaysAgo: 30 }, // inactive
].map((c, i) => ({ ...c, id: `33333333-3333-4333-8333-33333333333${i + 1}` }));

module.exports = {
  up: async (queryInterface) => {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Demo data must not be loaded in production.');
    }
    const now = Date.now();
    const memberships = [];
    const visits = [];
    const redemptions = [];

    for (const c of CUSTOMERS) {
      const total = c.redeemed * VISITS_REQUIRED + c.count;
      // Visits are two days apart, newest first.
      const times = Array.from(
        { length: total },
        (_, i) => new Date(now - (c.lastVisitDaysAgo + i * 2) * DAY),
      );
      memberships.push({
        shop_id: SHOP_ID,
        customer_id: c.id,
        current_count: c.count,
        total_visits: total,
        total_redeemed: c.redeemed,
        last_visit_at: times[0],
        joined_at: times[total - 1],
      });
      for (const time of times) {
        visits.push({ shop_id: SHOP_ID, customer_id: c.id, created_at: time });
      }
      for (let r = 0; r < c.redeemed; r++) {
        const time = times[c.count + r * VISITS_REQUIRED]; // the visit that filled that card
        redemptions.push({
          shop_id: SHOP_ID,
          customer_id: c.id,
          status: 'expired',
          created_at: time,
          expires_at: new Date(time.getTime() + 5 * 60 * 1000),
        });
      }
    }

    await queryInterface.sequelize.transaction(async (transaction) => {
      const insert = (table, rows) => queryInterface.bulkInsert(table, rows, { transaction });
      await insert('owners', [{ id: OWNER_ID, phone: '9876543210', name: 'Demo Owner' }]);
      await insert('shops', [
        {
          id: SHOP_ID,
          owner_id: OWNER_ID,
          name: 'Demo Momo Corner',
          phone: '9876543210',
          maps_url: 'https://maps.google.com/?q=Kolkata',
          reward_text: '1 Plate Momo',
          visits_required: VISITS_REQUIRED,
          visit_gap_minutes: 30,
          qr_secret: crypto.randomBytes(32).toString('hex'),
        },
      ]);
      await insert(
        'customers',
        CUSTOMERS.map((c, i) => ({
          id: c.id,
          phone: c.phone,
          name: c.name,
          created_at: memberships[i].joined_at,
        })),
      );
      await insert('memberships', memberships);
      await insert('visits', visits);
      await insert('redemptions', redemptions);
    });
  },

  down: (queryInterface) =>
    queryInterface.sequelize.transaction(async (transaction) => {
      const remove = (table, where) => queryInterface.bulkDelete(table, where, { transaction });
      const shopTables = [
        'redemptions',
        'count_adjustments',
        'visits',
        'memberships',
        'notifications',
      ];
      for (const table of shopTables) await remove(table, { shop_id: SHOP_ID });
      await remove('customers', { id: CUSTOMERS.map((c) => c.id) });
      await remove('shops', { id: SHOP_ID });
      await remove('owners', { id: OWNER_ID });
    }),
};
