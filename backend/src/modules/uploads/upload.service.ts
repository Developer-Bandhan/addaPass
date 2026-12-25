import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { QueryTypes } from 'sequelize';
import { env } from '../../config/env';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';

export const UPLOAD_URL = '/api/uploads';

/**
 * Matches only URLs returned by saveImage. New pictures are always JPEG; PNG and WebP are
 * still accepted for logos and offers saved before that rule (user decision, 2026-12-21).
 */
export const uploadUrlPattern = /^\/api\/uploads\/[0-9a-f-]{36}\.(png|jpg|webp)$/;

/** Detects JPEG from the file's own bytes. The name and type sent by the browser can lie. */
const isJpeg = (data: Buffer) => data.toString('latin1', 0, 3) === '\xff\xd8\xff';

/**
 * Stores a picture under a random name and returns its URL. Only JPEG: the app turns every
 * picture into a small JPEG before sending it, which keeps the server's disk from filling.
 */
export async function saveImage(data: unknown): Promise<string> {
  if (!Buffer.isBuffer(data) || !isJpeg(data)) {
    throw new AppError(400, 'BAD_IMAGE', 'Please choose a JPG picture.');
  }
  const name = `${randomUUID()}.jpg`;
  await mkdir(env.uploadDir, { recursive: true });
  await writeFile(path.join(env.uploadDir, name), data);
  return `${UPLOAD_URL}/${name}`;
}

/** Is this picture still used by a shop (logo, free item, gift, poster) or by an offer? */
async function isUsed(url: string): Promise<boolean> {
  const rows = await sequelize.query(
    `SELECT 1 FROM shops
      WHERE logo_url = :url OR reward_image_url = :url OR poster->>'photoUrl' = :url
         OR extra_rewards @> jsonb_build_array(jsonb_build_object('imageUrl', :url::text))
     UNION ALL
     SELECT 1 FROM notifications WHERE image_url = :url
     LIMIT 1`,
    { replacements: { url }, type: QueryTypes.SELECT },
  );
  return rows.length > 0;
}

/**
 * Deletes pictures that nothing uses any more. A picture still used somewhere else, even by
 * another shop, stays. Never fails the request that called it: a picture left behind only
 * takes a little space.
 */
export async function deleteUnusedImages(urls: string[]): Promise<void> {
  for (const url of new Set(urls)) {
    if (!uploadUrlPattern.test(url)) continue; // the pattern also keeps the path inside uploadDir
    try {
      if (await isUsed(url)) continue;
      await rm(path.join(env.uploadDir, path.basename(url)), { force: true });
    } catch (error) {
      console.error('Could not delete an unused picture', url, error);
    }
  }
}
