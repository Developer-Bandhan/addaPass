import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: './tests/global-setup.ts',
    env: {
      NODE_ENV: 'test',
      STATIC_OTP: '1234',
      AUTH_SECRET: 'test-secret-test-secret-test-secret',
      PAYMENT_PROVIDER: 'test',
      // Set here so the keys in .env never reach the tests: no real SMS, no real Razorpay.
      OTP_PROVIDER: 'static',
      OTPFLOW_API_KEY: '',
      RAZORPAY_KEY_ID: '',
      RAZORPAY_KEY_SECRET: '',
      RAZORPAY_WEBHOOK_SECRET: '',
      UPLOAD_DIR: 'uploads-test',
      VAPID_PUBLIC_KEY: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      VAPID_PRIVATE_KEY: 'test',
      VAPID_SUBJECT: 'mailto:test@example.com',
    },
    // All tests share one database, so test files run one after another.
    fileParallelism: false,
  },
});
