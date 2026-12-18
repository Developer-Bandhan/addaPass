import { sequelize } from '../../database';

export async function isDatabaseUp(): Promise<boolean> {
  try {
    await sequelize.query('SELECT 1');
    return true;
  } catch (err) {
    console.error('Database check failed:', err instanceof Error ? err.message : err);
    return false;
  }
}
