import { createApp } from './app';
import { env } from './config/env';
import { sequelize } from './database';
import { startComebacks, stopComebacks } from './modules/notifications/comeback.service';
import { startCardExpiry, stopCardExpiry } from './modules/visits/card-expiry.service';
import { startSender, stopSender } from './modules/notifications/sender.service';

const server = createApp().listen(env.port, (err?: Error) => {
  if (err) {
    console.error(`Could not start on port ${env.port}:`, err.message);
    process.exit(1);
  }
  startSender();
  startComebacks();
  startCardExpiry();
  console.log(`Backend running on http://localhost:${env.port}`);
});

function shutdown(): void {
  stopSender();
  stopComebacks();
  stopCardExpiry();
  server.close(async () => {
    await sequelize.close();
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
