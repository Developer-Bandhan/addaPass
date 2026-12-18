import express, { Router } from 'express';
import { env } from '../../config/env';
import { requireOwner } from '../../middleware/require-owner';
import { uploadImage } from './upload.controller';

export const uploadRoutes = Router();

// The request body is the image file itself.
uploadRoutes.post('/', requireOwner, express.raw({ type: 'image/*', limit: '2mb' }), uploadImage);

// File names are random and never reused, so browsers may cache them for good.
uploadRoutes.use(express.static(env.uploadDir, { index: false, immutable: true, maxAge: '365d' }));
