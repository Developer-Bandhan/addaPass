// pm2: keeps the backend and the frontend running, and starts them again after a crash or reboot.
// Both listen only on this server (127.0.0.1); Caddy is the way in from outside.
const APP = '/home/ubuntu/addapass/app';

module.exports = {
  apps: [
    {
      name: 'addapass-backend',
      cwd: `${APP}/backend`,
      script: 'dist/server.js',
      env: { NODE_ENV: 'production' },
      max_memory_restart: '350M',
      // Only one copy: the notification sender and the "We miss you" check must run once.
      instances: 1,
      kill_timeout: 10000,
    },
    {
      name: 'addapass-frontend',
      cwd: `${APP}/frontend`,
      script: 'node_modules/next/dist/bin/next',
      args: 'start -H 127.0.0.1 -p 3001',
      env: { NODE_ENV: 'production', BACKEND_URL: 'http://127.0.0.1:4000' },
      max_memory_restart: '450M',
      instances: 1,
    },
  ],
};
