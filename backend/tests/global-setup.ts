import { execSync } from 'node:child_process';

/** Rebuilds the test database before the test run. */
export default function setup(): void {
  const options = { env: { ...process.env, NODE_ENV: 'test' }, stdio: 'pipe' as const };
  execSync('npx sequelize-cli db:migrate:undo:all', options);
  execSync('npx sequelize-cli db:migrate', options);
}
