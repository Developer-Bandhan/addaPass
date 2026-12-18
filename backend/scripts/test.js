// Runs vitest. On Windows, VS Code can open terminals in "c:\..." instead of "C:\...",
// and vitest then loads itself twice and fails, so the drive letter is made uppercase first.
const { spawnSync } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..').replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const vitest = path.join(root, 'node_modules', 'vitest', 'vitest.mjs');
const args = process.argv.slice(2);

const result = spawnSync(process.execPath, [vitest, ...(args.length ? args : ['run'])], {
  cwd: root,
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
