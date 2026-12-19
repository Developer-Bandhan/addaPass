import type { RequestHandler } from 'express';
import { getOtpMode, setUseTestCode } from './otp.service';
import { otpModeSchema } from './otp.validation';

export const getMode: RequestHandler = async (_req, res) => {
  res.json(await getOtpMode());
};

export const saveMode: RequestHandler = async (req, res) => {
  await setUseTestCode(otpModeSchema.parse(req.body).useTestCode);
  res.json(await getOtpMode());
};
