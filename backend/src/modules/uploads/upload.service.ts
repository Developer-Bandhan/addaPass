import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env';
import { AppError } from '../../utils/app-error';

export const UPLOAD_URL = '/api/uploads';

/** Matches only URLs returned by saveImage. */
export const uploadUrlPattern = /^\/api\/uploads\/[0-9a-f-]{36}\.(png|jpg|webp)$/;

/** Detects the type from the file's own bytes. The name and type sent by the browser can lie. */
function imageExtension(data: Buffer): 'png' | 'jpg' | 'webp' | null {
  const text = (start: number, end: number) => data.toString('latin1', start, end);
  if (text(0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (text(0, 3) === '\xff\xd8\xff') return 'jpg';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp';
  return null;
}

/** Stores an image under a random name and returns its URL. */
export async function saveImage(data: unknown): Promise<string> {
  const extension = Buffer.isBuffer(data) ? imageExtension(data) : null;
  if (!extension) {
    throw new AppError(400, 'BAD_IMAGE', 'Please choose a PNG, JPG or WebP picture.');
  }
  const name = `${randomUUID()}.${extension}`;
  await mkdir(env.uploadDir, { recursive: true });
  await writeFile(path.join(env.uploadDir, name), data as Buffer);
  return `${UPLOAD_URL}/${name}`;
}
