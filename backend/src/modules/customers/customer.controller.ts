import type { Request, RequestHandler, Response } from 'express';
import { clientIp } from '../../utils/client-ip';
import { createLimiter } from '../../utils/rate-limit';
import { sendOtp } from '../otp/otp.service';
import { joinSource, pendingCookie } from '../visits/pending-cookie';
import { toVisitDto } from '../visits/visit.dto';
import { customerCookie } from './customer-cookie';
import { deleteDevice } from './customer-device.service';
import * as customerService from './customer.service';
import { joinSchema, loginSchema, requestOtpSchema } from './customer.validation';

const joinsPerIp = createLimiter('join-ip', 60, 15);
const joinsPerPhone = createLimiter('join-phone', 10, 15);

const userAgent = (req: Request) => req.get('user-agent') ?? null;

/** Replaces whatever login this browser had before. */
async function startSession(req: Request, res: Response, deviceToken: string): Promise<void> {
  const oldToken = customerCookie.read(req);
  if (oldToken) await deleteDevice(oldToken);
  customerCookie.set(res, deviceToken);
}

export const join: RequestHandler = async (req, res) => {
  const input = joinSchema.parse(req.body);
  await joinsPerIp.use(clientIp(req));
  await joinsPerPhone.use(input.phone);

  const { deviceToken, ...result } = await customerService.joinWithOtp({
    shopId: input.shopId,
    name: input.name,
    phone: input.phone,
    code: input.code,
    ip: clientIp(req),
    source: joinSource(req, input.source),
    userAgent: userAgent(req),
  });
  await startSession(req, res, deviceToken);
  if (input.source === 'scan') pendingCookie.clear(res);
  res.status(201).json(await toVisitDto(result));
};

export const requestOtp: RequestHandler = async (req, res) => {
  const { phone, shopId } = requestOtpSchema.parse(req.body);
  await sendOtp(phone, clientIp(req), { purpose: 'customer', shopId: shopId ?? null });
  res.json({ ok: true });
};

export const login: RequestHandler = async (req, res) => {
  const { phone, code } = loginSchema.parse(req.body);
  const deviceToken = await customerService.login(phone, code, clientIp(req), userAgent(req));
  await startSession(req, res, deviceToken);
  res.json({ ok: true });
};

export const logout: RequestHandler = async (req, res) => {
  const token = customerCookie.read(req);
  if (token) await deleteDevice(token);
  customerCookie.clear(res);
  res.json({ ok: true });
};
