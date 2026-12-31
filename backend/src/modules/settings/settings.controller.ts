import type { RequestHandler } from 'express';
import { listPosters, setPosterVisible } from './poster-designs.service';
import { getSettings, saveSettings } from './settings.service';
import { posterParamsSchema, posterVisibleSchema, SETTING_RANGES, settingsSchema } from './settings.validation';

export const getAll: RequestHandler = async (_req, res) => {
  res.json({ settings: await getSettings(), ranges: SETTING_RANGES });
};

export const getPosters: RequestHandler = async (_req, res) => {
  res.json({ posters: await listPosters() });
};

export const savePoster: RequestHandler = async (req, res) => {
  const { design } = posterParamsSchema.parse(req.params);
  await setPosterVisible(design, posterVisibleSchema.parse(req.body).isVisible);
  res.json({ posters: await listPosters() });
};

export const save: RequestHandler = async (req, res) => {
  res.json({ settings: await saveSettings(settingsSchema.parse(req.body)), ranges: SETTING_RANGES });
};
