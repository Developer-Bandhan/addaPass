import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { Branch } from '../src/modules/branches/branch.model';
import { CounterDevice } from '../src/modules/counter/counter-device.model';
import { createQrToken } from '../src/modules/counter/qr-token.service';
import { StaffLink } from '../src/modules/counter/staff-link.model';
import { createDevice } from '../src/modules/customers/customer-device.service';
import { Customer } from '../src/modules/customers/customer.model';
import { Redemption } from '../src/modules/redemptions/redemption.model';
import { Shop } from '../src/modules/shops/shop.model';
import { VisitRequest } from '../src/modules/visit-requests/visit-request.model';
import { Membership } from '../src/modules/visits/membership.model';
import { Visit } from '../src/modules/visits/visit.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

// Each branch counts visits its own way: SPEC "Each branch counts visits its own way".

const app = createApp();
const DAY = 86_400_000;
type Client = ReturnType<typeof request.agent>;

/** Main is at 0 m, Lake 5 km north, Park 5.02 km north (20 m from Lake). Mall uses the changing QR. */
const at = (metres: number, accuracy = 10) => ({
  latitude: 22.5726 + metres / 111_195,
  longitude: 88.3639,
  accuracy,
});
const place = (metres: number) => {
  const { latitude, longitude } = at(metres);
  return { latitude, longitude };
};
const LAKE = 5000;
const PARK = 5020;

let owner: Client;
let shop: Shop;
let url: string;
let lake: string;
let park: string;
let mall: string;

const setBranch = (id: string, body: object) => owner.patch(`${url}/branches/${id}`).send(body);
async function addBranch(name: string): Promise<string> {
  const { body } = await owner.post(`${url}/branches`).send({ name }).expect(201);
  return body.branches.at(-1).id;
}

beforeEach(async () => {
  await clearDatabase();
  owner = await ownerClient(app, '9811111111');
  const { id } = (await owner.post('/api/shops').send(shopInput)).body.shop;
  url = `/api/shops/${id}`;
  await Shop.update({ maxBranches: 50, maxCounters: 50 }, { where: { id } });
  await owner.patch(url).send({ visitMode: 'approve', location: place(0) }).expect(200);
  lake = await addBranch('Lake');
  park = await addBranch('Park');
  mall = await addBranch('Mall');
  await setBranch(lake, { visitMode: 'approve', location: place(LAKE) }).expect(200);
  await setBranch(park, { visitMode: 'approve', location: place(PARK) }).expect(200);
  shop = await Shop.findByPk(id, { rejectOnEmpty: true });
});
afterAll(() => sequelize.close());

async function member(phone: string, currentCount = 0) {
  const customer = await Customer.create({ phone, name: 'Rahul' });
  await Membership.create({ shopId: shop.id, customerId: customer.id, currentCount });
  const cookie = `vc_customer=${await createDevice(customer.id, null)}`;
  const post = (path: string, body: object) =>
    request(app).post(path).set('Cookie', cookie).send({ shopId: shop.id, ...body });
  return {
    id: customer.id,
    get: (path: string) => request(app).get(path).set('Cookie', cookie),
    ask: (position: object, branchId?: string) => post('/api/visit-requests', { position, branchId }),
    redeem: (body: object = {}) => post('/api/redemptions', body),
    scan: (branchId: string | null) =>
      post('/api/visits/scan', { token: createQrToken(shop, Date.now(), branchId).token }),
  };
}

const waiting = async (branch?: string) =>
  (await owner.get(`${url}/visit-requests${branch ? `?branch=${branch}` : ''}`).expect(200)).body.requests;
const tickets = async (branch?: string) =>
  (await owner.get(`${url}/redemptions${branch ? `?branch=${branch}` : ''}`).expect(200)).body.redemptions;

/** A phone without the owner's login that opened a link for a branch. */
async function staffPhone(branchId: string): Promise<Client> {
  const { body } = await owner.post(`${url}/counter-devices/staff-links`).send({ branchId }).expect(201);
  const phone = request.agent(app);
  await phone
    .post('/api/counter/staff-link/accept')
    .send({ token: tokenOf(body.path), name: 'Phone' })
    .expect(201);
  return phone;
}
const tokenOf = (path: string) => new URL(path, 'http://x').searchParams.get('t')!;

describe('A: the settings of a branch', () => {
  test('a new branch starts with the changing QR, and each one is set alone', async () => {
    const { branches } = (await owner.get(url).expect(200)).body.shop;
    expect(branches).toMatchObject([
      { id: 'main', visitMode: 'approve', location: place(0), visitRadius: 10 },
      { id: lake, visitMode: 'approve', location: place(LAKE) },
      { id: park, visitMode: 'approve' },
      { id: mall, visitMode: 'counter', location: null, visitRadius: 10, isOpen: true },
    ]);
    await setBranch(mall, { visitRadius: 42 }).expect(200);
    await setBranch('main', { visitRadius: 7 }).expect(200);
    const after = (await owner.get(url)).body.shop;
    expect(after.branches.map((b: { visitRadius: number }) => b.visitRadius)).toEqual([7, 10, 10, 42]);
    expect(after).toMatchObject({ visitRadius: 7, visitMode: 'approve' });
    expect(after.branches[3]).toMatchObject({ name: 'Mall', visitMode: 'counter', isOpen: true });
  });

  test('the printed QR needs the place of that branch', async () => {
    const res = await setBranch(mall, { visitMode: 'approve' }).expect(400);
    expect(res.body.error.code).toBe('NO_SHOP_LOCATION');
    await setBranch(mall, { visitRadius: 0 }).expect(400);
    await setBranch(mall, { location: { latitude: 91, longitude: 0 } }).expect(400);
  });

  test('customers learn the ways, and never the places', async () => {
    const shown = async () => await request(app).get(`/api/cards/${shop.id}`).expect(200);
    const res = await shown();
    expect(res.body.shop).toMatchObject({ visitMode: 'both', hasBranches: true });
    expect(res.text).not.toContain('latitude');
    await setBranch(mall, { isOpen: false }).expect(200);
    expect((await shown()).body.shop.visitMode).toBe('approve');
    for (const id of ['main', lake, park]) await setBranch(id, { visitMode: 'counter' }).expect(200);
    expect((await shown()).body.shop.visitMode).toBe('counter');
  });

  test('a counter screen shows the QR of its own branch', async () => {
    const path = async (branchId: string) => {
      await owner.post(`${url}/counter-devices`).send({ name: 'P', branchId }).expect(201);
      return (await owner.get('/api/counter/qr').expect(200)).body.path;
    };
    expect(await path(mall)).toMatch(/^\/v\//);
    expect(await path(lake)).toBe(`/s/${shop.id}`);
  });

  test('the smallest bill works only in the branches with the changing QR', async () => {
    await owner.patch(url).send({ minBill: 500 }).expect(200);
    await owner.post(`${url}/counter-devices`).send({ name: 'P', branchId: lake }).expect(201);
    expect((await owner.get('/api/counter/qr')).body.minBill).toBeNull();
    await owner.post('/api/counter/bill-qr').expect(409);
    await owner.post(`${url}/counter-devices`).send({ name: 'P', branchId: mall }).expect(201);
    expect((await owner.get('/api/counter/qr')).body.minBill).toBe(500);
    await owner.post('/api/counter/bill-qr').expect(201);
  });
});

describe('B: one printed QR for all branches', () => {
  test('the place says which branch it is, and the visit belongs to it', async () => {
    const client = await member('9000000001');
    expect((await client.ask(at(0)).expect(200)).body.status).toBe('waiting');
    expect(await waiting()).toMatchObject([{ branchName: 'Main branch' }]);
    await owner.post(`${url}/visit-requests/${(await waiting())[0].id}/accept`).expect(200);

    const second = await member('9000000002');
    await second.ask(at(LAKE - 35)).expect(403); // near none of them
    await second.ask(at(LAKE - 12), lake).expect(200);
    expect(await waiting('main')).toEqual([]);
    const [atLake] = await waiting(lake);
    expect(atLake).toMatchObject({ branchName: 'Lake' });
    await owner.post(`${url}/visit-requests/${atLake.id}/accept`).expect(200);
    const visits = await Visit.findAll({ order: [['createdAt', 'ASC']] });
    expect(visits.map((v) => v.branchId)).toEqual([null, lake]);
    expect((await VisitRequest.findByPk(atLake.id))!.decidedByDeviceId).toBeNull();
  });

  test('two branches close together: the customer says which one', async () => {
    const client = await member('9000000001');
    const { body } = await client.ask(at(LAKE + 9)).expect(200);
    expect(body).toEqual({
      status: 'choose_branch',
      branches: [
        { id: lake, name: 'Lake', address: null },
        { id: park, name: 'Park', address: null },
      ],
    });
    expect(await VisitRequest.count()).toBe(0);
    // An answer that does not fit the place is not taken.
    expect((await client.ask(at(LAKE + 9), 'main')).body.status).toBe('choose_branch');
    expect((await client.ask(at(LAKE + 9), park)).body.status).toBe('waiting');
    expect(await waiting(park)).toHaveLength(1);
    expect(await waiting(lake)).toHaveLength(0);
  });

  test('a wide distance does not ask when one branch is clearly nearer', async () => {
    await setBranch(park, { location: place(LAKE + 60), visitRadius: 100 }).expect(200);
    const client = await member('9000000001');
    expect((await client.ask(at(LAKE))).body.status).toBe('waiting');
    expect(await waiting(lake)).toHaveLength(1);
  });

  test('closed branches and branches with the changing QR are not looked at', async () => {
    const client = await member('9000000001');
    await setBranch(mall, { location: place(9000) }).expect(200);
    await client.ask(at(9000)).expect(403);
    await setBranch(park, { isOpen: false }).expect(200);
    expect((await client.ask(at(LAKE + 9))).body.status).toBe('waiting');
    expect(await waiting(lake)).toHaveLength(1);
  });

  test('a waiting visit goes to the branch where the customer is now', async () => {
    const client = await member('9000000001');
    await client.ask(at(0)).expect(200);
    await client.ask(at(LAKE - 12), lake).expect(200);
    expect(await waiting()).toMatchObject([{ branchName: 'Lake' }]);
  });

  test('each way refuses the QR of the other, per branch', async () => {
    const client = await member('9000000001');
    expect((await client.scan(lake).expect(409)).body.error.code).toBe('USE_PRINTED_QR');
    expect((await client.scan(null).expect(409)).body.error.code).toBe('USE_PRINTED_QR');
    expect((await client.scan(mall).expect(200)).body.status).toBe('counted');
    expect((await Visit.findOne())!.branchId).toBe(mall);
  });

  test('50 branches work', async () => {
    await Branch.bulkCreate(
      Array.from({ length: 46 }, (_, i) => ({
        shopId: shop.id,
        name: `B${i + 4}`,
        visitMode: 'approve' as const,
        ...place(10_000 + (i + 4) * 100),
      })),
    );
    await owner.post(`${url}/branches`).send({ name: 'Too many' }).expect(409);
    const client = await member('9000000001');
    await client.ask(at(10_000 + 49 * 100)).expect(200);
    expect(await waiting()).toMatchObject([{ branchName: 'B49' }]);
  });
});

describe('a free item in any branch', () => {
  const need = () => shop.visitsRequired;

  test('with the printed QR it needs the place, and goes to the list of that branch', async () => {
    const client = await member('9000000001', need());
    expect((await client.redeem().expect(400)).body.error.code).toBe('LOCATION_NEEDED');
    await client.redeem({ position: at(1000) }).expect(403);
    const asked = (await client.redeem({ position: at(LAKE + 9) }).expect(200)).body;
    expect(asked).toMatchObject({ redemption: null, branches: [{ id: lake }, { id: park }] });
    expect(await Redemption.count()).toBe(0);

    const { redemption } = (await client.redeem({ position: at(LAKE + 9), branchId: park }).expect(200)).body;
    expect(redemption).toMatchObject({ status: 'active', visitMode: 'approve' });
    expect(await tickets(park)).toMatchObject([{ id: redemption.id, branchName: 'Park' }]);
    expect(await tickets(lake)).toEqual([]);

    // The customer goes to another branch before it was given: the same ticket, no second item.
    const again = (await client.redeem({ position: at(0) }).expect(200)).body.redemption;
    expect(again.id).toBe(redemption.id);
    expect(await tickets(park)).toEqual([]);
    expect(await tickets('main')).toHaveLength(1);
  });

  test('in a branch with the changing QR the screen proves the place', async () => {
    const client = await member('9000000001', need());
    const token = (branch: string | null) => createQrToken(shop, Date.now(), branch).token;
    expect((await client.redeem({ token: token(lake) }).expect(409)).body.error.code).toBe('USE_PRINTED_QR');
    await client.redeem({ token: 'wrong' }).expect(400);
    const { redemption } = (await client.redeem({ token: token(mall) }).expect(200)).body;
    expect(redemption.visitMode).toBe('counter');
    expect((await Redemption.findOne())!.branchId).toBe(mall);
  });

  test('a shop with one open branch needs no place', async () => {
    for (const id of ['main', park, mall]) await setBranch(id, { isOpen: false }).expect(200);
    const client = await member('9000000001', need());
    await client.redeem().expect(200);
    expect((await Redemption.findOne())!.branchId).toBe(lake);
  });
});

describe('C: a staff phone', () => {
  test('sees and answers only its own branch, and it is saved who answered', async () => {
    const phone = await staffPhone(lake);
    const device = (await CounterDevice.findOne())!;
    expect((await phone.get('/api/counter/qr').expect(200)).body).toMatchObject({
      showsRequests: true,
      branchName: 'Lake',
    });
    const inMain = await member('9000000001');
    const inLake = await member('9000000002');
    await inMain.ask(at(0)).expect(200);
    await inLake.ask(at(LAKE - 12), lake).expect(200);

    const list = (await phone.get('/api/staff-phone/requests').expect(200)).body;
    expect(list).toMatchObject({ branchName: 'Lake', tickets: [] });
    expect(list.visits).toHaveLength(1);
    expect(list.visits[0]).toMatchObject({ customerName: 'Rahul', customerPhone: '0002' });

    const [other] = await waiting('main');
    for (const what of ['accept', 'reject']) {
      await phone.post(`/api/staff-phone/visit-requests/${other.id}/${what}`).expect(404);
    }
    const id = list.visits[0].id;
    await phone.post(`/api/staff-phone/visit-requests/${id}/accept`).expect(200);
    await phone.post(`/api/staff-phone/visit-requests/${id}/accept`).expect(409);
    expect(await VisitRequest.findByPk(id)).toMatchObject({
      status: 'accepted',
      decidedByDeviceId: device.id,
    });
    expect((await Visit.findOne())!.branchId).toBe(lake);
  });

  test('gives only the free items of its branch', async () => {
    const phone = await staffPhone(lake);
    const a = await member('9000000001', shop.visitsRequired);
    const b = await member('9000000002', shop.visitsRequired);
    const inMain = (await a.redeem({ position: at(0) })).body.redemption.id;
    const inLake = (await b.redeem({ position: at(LAKE - 12), branchId: lake })).body.redemption.id;
    expect((await phone.get('/api/staff-phone/requests')).body.tickets).toMatchObject([
      { id: inLake, rewardText: shopInput.rewardText, customerPhone: '0002' },
    ]);
    await phone.post(`/api/staff-phone/redemptions/${inMain}/give`).expect(404);
    await phone.post(`/api/staff-phone/redemptions/${inLake}/give`).expect(200);
    await phone.post(`/api/staff-phone/redemptions/${inLake}/give`).expect(409);
    expect(await Redemption.findByPk(inLake)).toMatchObject({
      status: 'given',
      givenMode: 'list',
      givenByDeviceId: (await CounterDevice.findOne())!.id,
    });
    expect((await Redemption.findByPk(inMain))!.status).toBe('active');
  });

  test('has no other rights', async () => {
    const phone = await staffPhone(lake);
    for (const path of ['', '/branches', '/dashboard/today', '/dashboard/customers', '/visit-requests', '/plan']) {
      await phone.get(`${url}${path}`).expect(401);
    }
    await phone.get('/api/shops').expect(401);
    // A counter screen that customers touch cannot accept visits.
    await owner.post(`${url}/counter-devices`).send({ name: 'P', branchId: lake }).expect(201);
    expect((await owner.get('/api/counter/qr')).body.showsRequests).toBe(false);
    await owner.get('/api/staff-phone/requests').expect(403);
    await request(app).get('/api/staff-phone/requests').expect(401);
  });

  test('the link works once, for 10 minutes, and says what it is for', async () => {
    const make = async () =>
      (await owner.post(`${url}/counter-devices/staff-links`).send({ branchId: lake }).expect(201)).body;
    const link = await make();
    const body = { token: tokenOf(link.path), name: 'Phone' };
    const used = async () =>
      (await owner.get(`${url}/counter-devices/staff-links/${link.id}`).expect(200)).body.isUsed;
    expect((await request(app).post('/api/counter/staff-link').send(body).expect(200)).body).toEqual({
      shopName: shopInput.name,
      branchName: 'Lake',
    });
    expect(await used()).toBe(false);
    const answers = await Promise.all(
      Array.from({ length: 4 }, () => request(app).post('/api/counter/staff-link/accept').send(body)),
    );
    expect(answers.map((a) => a.status).sort()).toEqual([201, 404, 404, 404]);
    expect(await used()).toBe(true);
    expect(await CounterDevice.count()).toBe(1);

    const late = await make();
    await StaffLink.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { id: late.id } });
    const old = { token: tokenOf(late.path), name: 'Phone' };
    await request(app).post('/api/counter/staff-link').send(old).expect(404);
    await request(app).post('/api/counter/staff-link/accept').send(old).expect(404);
  });

  test('only the owner makes links, and only for an open branch of the own shop', async () => {
    const path = '/counter-devices/staff-links';
    await request(app).post(`${url}${path}`).send({ branchId: lake }).expect(401);
    const other = await ownerClient(app, '9822222222');
    await other.post(`${url}${path}`).send({ branchId: lake }).expect(404);
    const own = (await other.post('/api/shops').send(shopInput)).body.shop.id;
    await other.post(`/api/shops/${own}${path}`).send({ branchId: lake }).expect(404);
    const link = (await owner.post(`${url}${path}`).send({ branchId: lake }).expect(201)).body;
    await other.get(`/api/shops/${own}${path}/${link.id}`).expect(200, { isUsed: false });
    await setBranch(lake, { isOpen: false }).expect(200);
    await owner.post(`${url}${path}`).send({ branchId: lake }).expect(404);
    await request(app)
      .post('/api/counter/staff-link/accept')
      .send({ token: tokenOf(link.path), name: 'P' })
      .expect(404);
  });

  test('counts as a phone of the plan; the owner picks the one that stops', async () => {
    await Shop.update({ maxCounters: 1 }, { where: { id: shop.id } });
    const first = await staffPhone(lake);
    const path = `${url}/counter-devices/staff-links`;
    expect((await owner.post(path).send({ branchId: park }).expect(409)).body.error.code).toBe('COUNTER_LIMIT');
    const replaceId = (await CounterDevice.findOne())!.id;
    const link = (await owner.post(path).send({ branchId: park, replaceId }).expect(201)).body;
    await first.get('/api/staff-phone/requests').expect(200); // stops only when the link is used
    const second = request.agent(app);
    await second
      .post('/api/counter/staff-link/accept')
      .send({ token: tokenOf(link.path), name: 'New' })
      .expect(201);
    await first.get('/api/staff-phone/requests').expect(401);
    expect((await second.get('/api/staff-phone/requests').expect(200)).body.branchName).toBe('Park');
  });

  test('the owner stops it, and closing the branch or turning the shop off stops it', async () => {
    const phone = await staffPhone(lake);
    const { devices } = (await owner.get(`${url}/counter-devices`).expect(200)).body;
    expect(devices).toMatchObject([{ branchName: 'Lake', isStaff: true }]);
    await owner.post(`${url}/counter-devices/${devices[0].id}/revoke`).expect(200);
    await phone.get('/api/staff-phone/requests').expect(401);

    const second = await staffPhone(lake);
    await setBranch(lake, { isOpen: false }).expect(200);
    await second.get('/api/staff-phone/requests').expect(401);

    const third = await staffPhone(park);
    await shop.update({ turnedOffAt: new Date() });
    await third.get('/api/staff-phone/requests').expect(401);
  });
});

describe('D: numbers of one branch', () => {
  const stats = async (query = '') =>
    (await owner.get(`${url}/dashboard/stats?last=7${query}`).expect(200)).body.stats;
  const today = async (branch?: string) =>
    (await owner.get(`${url}/dashboard/today${branch ? `?branch=${branch}` : ''}`).expect(200)).body.today;

  test('visits, new customers, came back and free items, and the parts make the whole', async () => {
    const old = await member('9000000001');
    const fresh = await member('9000000002');
    await member('9000000003'); // joined from the poster, no visit yet
    await Membership.update(
      { joinedAt: new Date(Date.now() - 20 * DAY) },
      { where: { customerId: old.id } },
    );
    const visit = (customerId: string, branchId: string | null, daysAgo = 0) =>
      Visit.create({ shopId: shop.id, customerId, branchId, createdAt: new Date(Date.now() - daysAgo * DAY) });
    await visit(old.id, lake, 20);
    await visit(old.id, null);
    await visit(old.id, lake);
    await visit(fresh.id, null, 0);
    await visit(fresh.id, lake, 1); // the first visit was at Lake
    await Redemption.create({
      shopId: shop.id,
      customerId: old.id,
      branchId: lake,
      status: 'given',
      givenAt: new Date(),
      givenMode: 'list',
    });

    expect((await stats()).current).toEqual({ visits: 4, newCustomers: 2, redemptions: 1, cameBack: 1 });
    const inLake = await stats(`&branch=${lake}`);
    expect(inLake.current).toEqual({ visits: 2, newCustomers: 1, redemptions: 1, cameBack: 1 });
    const sum = (rows: { visits: number }[]) => rows.reduce((n, row) => n + row.visits, 0);
    expect([sum(inLake.hours), sum(inLake.perDay)]).toEqual([2, 2]);
    expect(inLake.branches).toHaveLength(4); // the list still compares all of them
    const inMain = await stats('&branch=main');
    expect(inMain.current).toEqual({ visits: 2, newCustomers: 0, redemptions: 0, cameBack: 1 });

    expect(await today()).toEqual({ visits: 3, newCustomers: 2, redemptions: 1 });
    expect(await today(lake)).toEqual({ visits: 1, newCustomers: 1, redemptions: 1 });
    expect(await today('main')).toEqual({ visits: 2, newCustomers: 0, redemptions: 0 });
    await owner.get(`${url}/dashboard/today?branch=x`).expect(400);
  });
});
