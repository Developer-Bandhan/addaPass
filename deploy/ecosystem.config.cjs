// pm2: keeps the backend and the frontend running, and starts them again after a crash or reboot.
// Both listen only on this server (127.0.0.1); Caddy is the way in from outside.
// "current" points to the live version folder (see deploy.sh).
const APP = '/home/ubuntu/addapass/current';

module.exports = {
  apps: [
    {
      name: 'addapass-backend',
      cwd: `${APP}/backend`,
      script: 'dist/server.js',
      env: { NODE_ENV: 'production' },
      max_memory_restart: '350M',
      // One plain process: the notification sender and the "We miss you" check must run once.
      exec_mode: 'fork',
      kill_timeout: 10000,
    },
    {
      name: 'addapass-frontend',
      cwd: `${APP}/frontend`,
      script: 'node_modules/next/dist/bin/next',
      // "localhost", not 127.0.0.1: Next.js calls itself localhost inside src/proxy.ts, and with
      // another name here /admin without the secret link gives a 500 instead of a 404.
      args: 'start -H localhost -p 3001',
      env: { NODE_ENV: 'production', BACKEND_URL: 'http://127.0.0.1:4000' },
      max_memory_restart: '450M',
      exec_mode: 'fork',
    },
  ],
};
