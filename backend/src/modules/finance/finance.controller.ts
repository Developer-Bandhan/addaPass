import type { RequestHandler } from 'express';
import { readWallet } from '../otp/otp.service';
import * as finance from './finance.service';
import { expenseIdSchema, expenseSchema, reportQuerySchema } from './finance.validation';

export const getReport: RequestHandler = async (req, res) => {
  res.json(await finance.getReport(reportQuerySchema.parse(req.query)));
};

export const getCosts: RequestHandler = async (_req, res) => {
  // First, because it saves a new recharge that the list below then has.
  const wallet = await readWallet();
  res.json({ wallet, ...(await finance.getCosts()) });
};

export const addExpense: RequestHandler = async (req, res) => {
  await finance.addExpense(expenseSchema.parse(req.body));
  res.status(201).json({ ok: true });
};

export const deleteExpense: RequestHandler = async (req, res) => {
  await finance.deleteExpense(expenseIdSchema.parse(req.params).id);
  res.json({ ok: true });
};
