// Deletes all data, rebuilds every table and loads the demo data.
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env'), quiet: true });
const { execSync } = require('child_process');

const host = new URL(process.env.DATABASE_URL).hostname;
if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1'].includes(host)) {
  console.error('db:reset only runs against a local development database.');
  process.exit(1);
}

for (const step of ['db:migrate:undo:all', 'db:migrate', 'db:seed:all']) {
  execSync(`npx sequelize-cli ${step}`, { stdio: 'inherit' });
}
