import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env'), quiet: true });

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });
/** "KEY=" with nothing after it counts as not set. */
const optional = <T extends z.ZodType>(type: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), type.optional());

const schema = z
  .object({
    // No default: a live server that lost NODE_ENV would otherwise start in development,
    // with the test code allowed and cookies without Secure.
    NODE_ENV: z.enum(['development', 'test', 'production'], {
      error: 'Set NODE_ENV to development, test or production',
    }),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: postgresUrl,
    TEST_DATABASE_URL: postgresUrl.optional(),
    DATABASE_SSL: z.enum(['true', 'false']).default('false'),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).default(10),
    // The SMS company. static: none, only the fixed code. otpflow: otpflow.in; the admin panel
    // then switches between the fixed test code and real SMS.
    OTP_PROVIDER: z.enum(['static', 'otpflow']).default('static'),
    STATIC_OTP: z.string().regex(/^\d{4}$/, 'Must be 4 digits'),
    OTPFLOW_API_KEY: optional(z.string().startsWith('otpf_', 'Starts with otpf_')),
    ALLOW_STATIC_OTP: z.enum(['true', 'false']).default('false'),
    AUTH_SECRET: z.string().min(32, 'Must be at least 32 characters'),
    UPLOAD_DIR: z.string().min(1).default('uploads'),
    VAPID_PUBLIC_KEY: z.string().min(1, 'Run: npx web-push generate-vapid-keys'),
    VAPID_PRIVATE_KEY: z.string().min(1, 'Run: npx web-push generate-vapid-keys'),
    VAPID_SUBJECT: z.string().regex(/^(mailto:|https:\/\/)/, 'Must start with mailto: or https://'),
    PAYMENT_PROVIDER: z.enum(['none', 'test', 'razorpay']).default('none'),
    ALLOW_TEST_PAYMENT: z.enum(['true', 'false']).default('false'),
    // Razorpay dashboard: Account & Settings > API keys, and the Webhooks tab.
    RAZORPAY_KEY_ID: optional(z.string().regex(/^rzp_(test|live)_\w+$/, 'Starts with rzp_test_ or rzp_live_')),
    RAZORPAY_KEY_SECRET: optional(z.string()),
    RAZORPAY_WEBHOOK_SECRET: optional(z.string()),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
  })
  .refine((v) => v.OTP_PROVIDER !== 'otpflow' || v.OTPFLOW_API_KEY, {
    path: ['OTPFLOW_API_KEY'],
    message: 'Required when OTP_PROVIDER=otpflow (otpflow.in dashboard > API keys)',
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
  )
  .refine(
    (v) => v.PAYMENT_PROVIDER !== 'razorpay' || (v.RAZORPAY_KEY_ID && v.RAZORPAY_KEY_SECRET),
    {
      path: ['RAZORPAY_KEY_ID'],
      message: 'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are needed for PAYMENT_PROVIDER=razorpay.',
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
  otp: {
    provider: values.OTP_PROVIDER,
    staticCode: values.STATIC_OTP,
    /** In production the fixed code works only with ALLOW_STATIC_OTP=true. */
    testCodeAllowed: values.NODE_ENV !== 'production' || values.ALLOW_STATIC_OTP === 'true',
    otpflowApiKey: values.OTPFLOW_API_KEY ?? '',
  },
  authSecret: values.AUTH_SECRET,
  uploadDir: path.resolve(__dirname, '..', '..', values.UPLOAD_DIR),
  vapid: {
    subject: values.VAPID_SUBJECT,
    publicKey: values.VAPID_PUBLIC_KEY,
    privateKey: values.VAPID_PRIVATE_KEY,
  },
  paymentProvider: values.PAYMENT_PROVIDER,
  razorpay: {
    keyId: values.RAZORPAY_KEY_ID ?? '',
    keySecret: values.RAZORPAY_KEY_SECRET ?? '',
    /** Empty: webhooks are refused. Payments still finish when the owner's page reports them. */
    webhookSecret: values.RAZORPAY_WEBHOOK_SECRET ?? '',
  },
  trustProxyHops: values.TRUST_PROXY_HOPS,
};
