import type { RequestHandler } from 'express';
import { isDatabaseUp } from './health.service';

export const getHealth: RequestHandler = async (_req, res) => {
  const database = await isDatabaseUp();
  res.status(database ? 200 : 503).json({ backend: true, database });
};
