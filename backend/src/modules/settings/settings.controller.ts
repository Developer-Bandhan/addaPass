import type { RequestHandler } from 'express';
import { getSettings, saveSettings } from './settings.service';
import { SETTING_RANGES, settingsSchema } from './settings.validation';

export const getAll: RequestHandler = async (_req, res) => {
  res.json({ settings: await getSettings(), ranges: SETTING_RANGES });
};

export const save: RequestHandler = async (req, res) => {
  res.json({ settings: await saveSettings(settingsSchema.parse(req.body)), ranges: SETTING_RANGES });
};
