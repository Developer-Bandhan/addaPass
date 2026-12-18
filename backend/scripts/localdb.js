// Runs a private PostgreSQL for local development in <project>/.localdb.
// It listens only on this computer and has no password. Never use it in production.
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PORT = '5434';
const DATABASES = ['visitcard', 'visitcard_test'];
const dataDir = path.resolve(__dirname, '..', '..', '.localdb');
const logFile = path.join(dataDir, 'server.log');

function findBinDir() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  const root = 'C:\\Program Files\\PostgreSQL';
  if (process.platform === 'win32' && fs.existsSync(root)) {
    const newest = fs
      .readdirSync(root)
      .filter((name) => fs.existsSync(path.join(root, name, 'bin', 'initdb.exe')))
      .sort((a, b) => Number(b) - Number(a))[0];
    if (newest) return path.join(root, newest, 'bin');
  }
  return ''; // use PATH
}

const binDir = findBinDir();
const bin = (name) => (binDir ? path.join(binDir, name) : name);
const run = (name, args, options) =>
  execFileSync(bin(name), args, { stdio: 'inherit', ...options });
const isRunning = () => spawnSync(bin('pg_ctl'), ['status', '-D', dataDir]).status === 0;

function start() {
  if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    run('initdb', ['-D', dataDir, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C']);
  }
  if (!isRunning()) {
    // Its own hidden console: Ctrl+C or closing this terminal does not stop the database.
    // After a PC shutdown it repairs itself first, which can take more than a minute.
    run(
      'pg_ctl',
      ['start', '-w', '-t', '180', '-D', dataDir, '-l', logFile, '-o', `-p ${PORT} -h 127.0.0.1`],
      { stdio: 'ignore', windowsHide: true },
    );
  }
  const connection = ['-h', '127.0.0.1', '-p', PORT, '-U', 'postgres'];
  const existing = execFileSync(
    bin('psql'),
    [...connection, '-d', 'postgres', '-Atc', 'SELECT datname FROM pg_database'],
    { encoding: 'utf8' },
  ).split(/\r?\n/);
  for (const name of DATABASES) {
    if (!existing.includes(name)) run('createdb', [...connection, name]);
  }
  console.log(`Local PostgreSQL is running on port ${PORT}.`);
}

function stop() {
  if (isRunning()) run('pg_ctl', ['stop', '-D', dataDir, '-m', 'fast']);
  else console.log('Local PostgreSQL is not running.');
}

const command = { start, stop }[process.argv[2]];
if (!command) {
  console.error('Usage: node scripts/localdb.js start|stop');
  process.exit(1);
}
command();
