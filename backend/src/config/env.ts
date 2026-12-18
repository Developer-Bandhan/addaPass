import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env'), quiet: true });

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: postgresUrl,
    TEST_DATABASE_URL: postgresUrl.optional(),
    DATABASE_SSL: z.enum(['true', 'false']).default('false'),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).default(10),
    OTP_PROVIDER: z.enum(['static']).default('static'),
    STATIC_OTP: z.string().regex(/^\d{4}$/, 'Must be 4 digits'),
    ALLOW_STATIC_OTP: z.enum(['true', 'false']).default('false'),
    AUTH_SECRET: z.string().min(32, 'Must be at least 32 characters'),
    UPLOAD_DIR: z.string().min(1).default('uploads'),
    VAPID_PUBLIC_KEY: z.string().min(1, 'Run: npx web-push generate-vapid-keys'),
    VAPID_PRIVATE_KEY: z.string().min(1, 'Run: npx web-push generate-vapid-keys'),
    VAPID_SUBJECT: z.string().regex(/^(mailto:|https:\/\/)/, 'Must start with mailto: or https://'),
    PAYMENT_PROVIDER: z.enum(['none', 'test']).default('none'),
    ALLOW_TEST_PAYMENT: z.enum(['true', 'false']).default('false'),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
  })
  .refine((v) => v.NODE_ENV !== 'test' || v.TEST_DATABASE_URL, {
    path: ['TEST_DATABASE_URL'],
    message: 'Required when running tests',
  })
  .refine(
    (v) =>
      v.NODE_ENV !== 'production' || v.OTP_PROVIDER !== 'static' || v.ALLOW_STATIC_OTP === 'true',
    {
      path: ['OTP_PROVIDER'],
      message:
        'The static OTP lets anyone log in as any owner. Use a real OTP provider in production.',
    },
  )
  .refine(
    (v) =>
      v.NODE_ENV !== 'production' ||
      v.PAYMENT_PROVIDER !== 'test' ||
      v.ALLOW_TEST_PAYMENT === 'true',
    {
      path: ['PAYMENT_PROVIDER'],
      message:
        'With the test payment every shop can renew for free. Use "none" or a real gateway in production.',
    },
  );

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

const values = parsed.data;

export const env = {
  nodeEnv: values.NODE_ENV,
  isProduction: values.NODE_ENV === 'production',
  port: values.PORT,
  database: {
    url: values.NODE_ENV === 'test' ? values.TEST_DATABASE_URL! : values.DATABASE_URL,
    ssl: values.DATABASE_SSL === 'true',
    poolMax: values.DATABASE_POOL_MAX,
  },
  staticOtp: values.STATIC_OTP,
  authSecret: values.AUTH_SECRET,
  uploadDir: path.resolve(__dirname, '..', '..', values.UPLOAD_DIR),
  vapid: {
    subject: values.VAPID_SUBJECT,
    publicKey: values.VAPID_PUBLIC_KEY,
    privateKey: values.VAPID_PRIVATE_KEY,
  },
  paymentProvider: values.PAYMENT_PROVIDER,
  trustProxyHops: values.TRUST_PROXY_HOPS,
};
