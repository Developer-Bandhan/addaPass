import request from 'supertest';
import { afterAll, expect, test, vi } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';

const app = createApp();
afterAll(() => sequelize.close());

test('health reports backend and database as up', async () => {
  const res = await request(app).get('/api/health');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ backend: true, database: true });
});

test('health returns 503 when the database is down', async () => {
  vi.spyOn(console, 'error').mockImplementationOnce(() => {});
  vi.spyOn(sequelize, 'query').mockRejectedValueOnce(new Error('down'));
  const res = await request(app).get('/api/health');
  expect(res.status).toBe(503);
  expect(res.body).toEqual({ backend: true, database: false });
});

test('API answers are never kept by a browser or a CDN', async () => {
  for (const url of ['/api/health', '/api/nope']) {
    const res = await request(app).get(url);
    expect(res.headers['cache-control']).toBe('no-store');
  }
});

test('unknown URL returns a JSON 404', async () => {
  const res = await request(app).get('/api/nope');
  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe('NOT_FOUND');
});

test('malformed JSON returns 400', async () => {
  const res = await request(app)
    .post('/api/health')
    .set('Content-Type', 'application/json')
    .send('{bad');
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('BAD_REQUEST');
});
