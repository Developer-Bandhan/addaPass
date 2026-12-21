import { readdir, stat, statfs } from 'node:fs/promises';
import path from 'node:path';
import { QueryTypes } from 'sequelize';
import { env } from '../../config/env';
import { sequelize } from '../../database';

async function folderSize(dir: string): Promise<{ bytes: number; files: number }> {
  let bytes = 0;
  let files = 0;
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const inner = await folderSize(full);
      bytes += inner.bytes;
      files += inner.files;
    } else if (entry.isFile()) {
      bytes += (await stat(full)).size;
      files += 1;
    }
  }
  return { bytes, files };
}

/** For the admin: room on the server's disk, the uploaded pictures and the database. Only read. */
export async function getServerInfo() {
  const [disk, uploads, [database]] = await Promise.all([
    statfs(env.uploadDir)
      .then((s) => ({ totalBytes: s.blocks * s.bsize, freeBytes: s.bavail * s.bsize }))
      .catch(() => null),
    folderSize(env.uploadDir),
    sequelize.query<{ bytes: string }>('SELECT pg_database_size(current_database()) AS bytes', {
      type: QueryTypes.SELECT,
    }),
  ]);
  return {
    /** Null when the system cannot tell. The database is on the same disk on the live server. */
    disk,
    uploads,
    databaseBytes: Number(database!.bytes),
  };
}
