import type { RequestHandler } from 'express';
import { getOtpMode, getSmsNumbers, setUseTestCode } from './otp.service';
import { otpModeSchema } from './otp.validation';

export const getMode: RequestHandler = async (_req, res) => {
  res.json(await getOtpMode());
};

/** ?kind=test: codes that used the test code instead of real SMS. */
export const getSms: RequestHandler = async (req, res) => {
  res.json(await getSmsNumbers(req.query.kind === 'test'));
};

export const saveMode: RequestHandler = async (req, res) => {
  await setUseTestCode(otpModeSchema.parse(req.body).useTestCode);
  res.json(await getOtpMode());
};
