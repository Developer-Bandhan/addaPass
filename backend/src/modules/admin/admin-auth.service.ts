import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { Op } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { createLimiter } from '../../utils/rate-limit';
import { createSignedToken, createToken, hashToken, readSignedToken } from '../../utils/tokens';
import { GATE_DAYS, SESSION_DAYS } from './admin-cookies';
import { Admin, AdminSession } from './admin.model';
import { createTotpSecret, findTotpStep, totpUrl } from './totp';

const GATE_PURPOSE = 'admin-gate';
const DAY_MINUTES = 24 * 60;

const SCRYPT: ScryptOptions = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 32, SCRYPT, (err, key) => (err ? reject(err) : resolve(key))),
  );

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(password, salt)).toString('hex')}`;
}

async function isPasswordRight(password: string, stored: string): Promise<boolean> {
  const [salt = '', hash = ''] = stored.split(':');
  return timingSafeEqual(await derive(password, salt), Buffer.from(hash, 'hex'));
}

/** Makes the one admin. An earlier link, password, authenticator and login stop working. */
export async function setupAdmin(password: string): Promise<{ gateKey: string }> {
  const gateKey = createToken();
  const values = {
    gateKeyHash: hashToken(gateKey),
    passwordHash: await hashPassword(password),
    totpSecret: createTotpSecret(),
  };
  await sequelize.transaction(async (transaction) => {
    await Admin.destroy({ where: {}, transaction });
    await Admin.create(values, { transaction });
  });
  return { gateKey };
}

/** Checks the key in the secret link. Returns the value for the device's cookie. */
export async function openGate(key: string): Promise<string | null> {
  const gateKeyHash = hashToken(key);
  const admin = await Admin.findOne({ where: { gateKeyHash } });
  return admin && createSignedToken(GATE_PURPOSE, gateKeyHash, GATE_DAYS * DAY_MINUTES);
}

/** The admin whose secret link was opened on this device. */
export async function findAdminByGate(cookie: string): Promise<Admin | null> {
  const gateKeyHash = readSignedToken(GATE_PURPOSE, cookie);
  return gateKeyHash ? Admin.findOne({ where: { gateKeyHash } }) : null;
}

export type LoginResult =
  | { status: 'code_needed'; setup: { secret: string; url: string } | null }
  | { status: 'ok'; sessionToken: string };

// One limit for everybody together: only devices that opened the secret link get this far.
const wrongLogins = createLimiter('admin-login', 5, 15);
const LIMIT_KEY = 'all';

/**
 * Without a code this only checks the password. The authenticator key is shown as long as no code
 * was ever used, so that the admin can connect the app at the first login.
 */
export async function login(
  admin: Admin,
  password: string,
  code: string | null,
): Promise<LoginResult> {
  // Used up before checking, so many guesses at the same moment are counted too.
  await wrongLogins.use(LIMIT_KEY);
  if (!(await isPasswordRight(password, admin.passwordHash))) {
    throw new AppError(400, 'WRONG_PASSWORD', 'Wrong password.');
  }
  if (code === null) {
    await wrongLogins.refund(LIMIT_KEY);
    const secret = admin.totpSecret;
    const isConnected = admin.totpLastStep !== null;
    return { status: 'code_needed', setup: isConnected ? null : { secret, url: totpUrl(secret) } };
  }

  const step = findTotpStep(admin.totpSecret, code);
  // Every code works once, also when two logins use it at the same moment.
  const [accepted] =
    step === null
      ? [0]
      : await Admin.update(
          { totpLastStep: step },
          { where: { id: admin.id, totpLastStep: { [Op.or]: [null, { [Op.lt]: step }] } } },
        );
  if (accepted === 0) {
    throw new AppError(400, 'WRONG_CODE', 'Wrong code. Use the newest code from the app.');
  }
  await wrongLogins.reset(LIMIT_KEY);
  return { status: 'ok', sessionToken: await createSession(admin.id) };
}

async function createSession(adminId: string): Promise<string> {
  const now = Date.now();
  await AdminSession.destroy({ where: { expiresAt: { [Op.lte]: new Date(now) } } });
  const token = createToken();
  await AdminSession.create({
    adminId,
    tokenHash: hashToken(token),
    expiresAt: new Date(now + SESSION_DAYS * DAY_MINUTES * 60_000),
  });
  return token;
}

export async function isLoggedIn(adminId: string, token: string): Promise<boolean> {
  const where = { adminId, tokenHash: hashToken(token), expiresAt: { [Op.gt]: new Date() } };
  return (await AdminSession.count({ where })) > 0;
}

const othersOf = (adminId: string, token: string) => ({
  adminId,
  tokenHash: { [Op.ne]: hashToken(token) },
  expiresAt: { [Op.gt]: new Date() },
});

/** Other devices where the admin is logged in. */
export const countOtherSessions = (adminId: string, token: string): Promise<number> =>
  AdminSession.count({ where: othersOf(adminId, token) });

export const logoutOthers = (adminId: string, token: string): Promise<number> =>
  AdminSession.destroy({ where: othersOf(adminId, token) });

export const logout = (token: string): Promise<number> =>
  AdminSession.destroy({ where: { tokenHash: hashToken(token) } });
