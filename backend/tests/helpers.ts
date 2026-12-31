import type { Express } from 'express';
import request from 'supertest';
import { sequelize } from '../src/database';
import { forgetSettings } from '../src/modules/settings/settings.service';

/** Empties every table. Only ever runs on the test database. */
export async function clearDatabase(): Promise<void> {
  if (process.env.NODE_ENV !== 'test') throw new Error('Tests only');
  await sequelize.query(
    'TRUNCATE admins, admin_actions, discounts, owners, shops, customers, notifications, rate_limits, otp_codes, otp_sends, expenses, page_analytics RESTART IDENTITY CASCADE',
  );
  await sequelize.query(
    'UPDATE app_settings SET otp_wrong_tries = 3, sms_per_phone_day = 10, sms_per_day = 300, owner_login_days = 30, customer_login_days = 365, owner_lock_minutes = 5, offer_inbox_days = 30, hidden_posters = DEFAULT',
  );
  forgetSettings();
  await sequelize.query('UPDATE otp_settings SET use_test_code = true, wallet_balance = NULL, wallet_seen_at = NULL');
}

/** Signs up an owner and returns a client that keeps the login cookie. */
export async function ownerClient(app: Express, phone: string) {
  const client = request.agent(app);
  const login = await client.post('/api/owners/login').send({ phone, code: '1234' });
  await client
    .post('/api/owners/signup')
    .send({ signupToken: login.body.signupToken, name: 'Test Owner' })
    .expect(201);
  return client;
}

export const shopInput = { name: 'Momo Corner', phone: '9876543210', rewardText: '1 Plate Momo' };
