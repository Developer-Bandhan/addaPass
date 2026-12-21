import type { RequestHandler } from 'express';
import { currentOwner } from '../../middleware/require-owner';
import { clientIp } from '../../utils/client-ip';
import { sendOtp } from '../otp/otp.service';
import { ownerCookie } from './owner-cookie';
import { deleteSession } from './owner-session.service';
import type { Owner } from './owner.model';
import * as ownerService from './owner.service';
import { loginSchema, requestOtpSchema, signupSchema } from './owner.validation';

const toOwnerDto = (owner: Owner) => ({ id: owner.id, name: owner.name, phone: owner.phone });

export const requestOtp: RequestHandler = async (req, res) => {
  const { phone } = requestOtpSchema.parse(req.body);
  await sendOtp(phone, clientIp(req), { purpose: 'owner' });
  res.json({ ok: true });
};

export const login: RequestHandler = async (req, res) => {
  const { phone, code } = loginSchema.parse(req.body);
  const result = await ownerService.login(phone, code, clientIp(req));
  if (result.isNew) {
    res.json({ isNew: true, signupToken: result.signupToken });
    return;
  }
  ownerCookie.set(res, result.sessionToken);
  res.json({ isNew: false, owner: toOwnerDto(result.owner) });
};

export const signup: RequestHandler = async (req, res) => {
  const { signupToken, name } = signupSchema.parse(req.body);
  const { owner, sessionToken } = await ownerService.signup(signupToken, name);
  ownerCookie.set(res, sessionToken);
  res.status(201).json({ owner: toOwnerDto(owner) });
};

export const logout: RequestHandler = async (req, res) => {
  const token = ownerCookie.read(req);
  if (token) await deleteSession(token);
  ownerCookie.clear(res);
  res.json({ ok: true });
};

export const getMe: RequestHandler = (req, res) => {
  res.json({ owner: toOwnerDto(currentOwner(req)) });
};
