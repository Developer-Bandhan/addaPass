import { createHmac, randomInt } from 'node:crypto';
import { Op } from 'sequelize';
import { env } from '../../config/env';
import { getSettings } from '../settings/settings.service';
import { OtpCode } from './otp.model';
import type { OtpProvider, SmsSender } from './otp.provider';

export const OTP_MINUTES = 10;

/** With our secret, so the hashes in the database do not give the 4-digit codes away. */
const hashCode = (phone: string, code: string) =>
  createHmac('sha256', env.authSecret).update(`otp.${phone}.${code}`).digest('hex');

/**
 * Codes made and checked by this server; the SMS service only delivers them. So another SMS
 * service can be used by changing `sendSms` alone.
 */
export function createSmsOtpProvider(sendSms: SmsSender): OtpProvider {
  return {
    sendsSms: true,

    async send(phone) {
      const code = String(randomInt(0, 10_000)).padStart(4, '0');
      await OtpCode.upsert({
        phone,
        codeHash: hashCode(phone, code),
        expiresAt: new Date(Date.now() + OTP_MINUTES * 60_000),
        wrongTries: 0,
        createdAt: new Date(),
      });
      return sendSms(phone, code, OTP_MINUTES);
    },

    async verify(phone, code) {
      // Wrong codes allowed for one sent code (admin Settings, default 3). Then a new code is needed.
      const { otpWrongTries } = await getSettings();
      // One statement: a right code works once, also when sent many times at the same moment.
      const used = await OtpCode.destroy({
        where: {
          phone,
          codeHash: hashCode(phone, code),
          expiresAt: { [Op.gt]: new Date() },
          wrongTries: { [Op.lt]: otpWrongTries },
        },
      });
      if (used === 1) return true;
      await OtpCode.increment('wrongTries', { where: { phone } });
      return false;
    },
  };
}
