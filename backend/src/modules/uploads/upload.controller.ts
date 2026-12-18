import type { RequestHandler } from 'express';
import { currentOwner } from '../../middleware/require-owner';
import { createLimiter } from '../../utils/rate-limit';
import { saveImage } from './upload.service';

const uploadsPerOwner = createLimiter('upload-owner', 30, 60);

export const uploadImage: RequestHandler = async (req, res) => {
  await uploadsPerOwner.use(currentOwner(req).id);
  res.status(201).json({ url: await saveImage(req.body) });
};
