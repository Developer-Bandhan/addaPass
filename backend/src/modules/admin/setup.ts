// npm run admin:setup [-- https://your-site.com]
// Makes the admin login and prints the secret link. Run it again when the link, the password or
// the phone with the authenticator app is lost: everything from before stops working.
import { createInterface } from 'node:readline/promises';
import { sequelize } from '../../database';
import { createToken } from '../../utils/tokens';
import { setupAdmin } from './admin-auth.service';

const MIN_PASSWORD_LENGTH = 10;

async function askPassword(): Promise<string> {
  if (!process.stdin.isTTY) return '';
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question(
    `Choose a password (at least ${MIN_PASSWORD_LENGTH} characters), or press Enter to get one: `,
  );
  terminal.close();
  return answer.trim();
}

async function main(): Promise<void> {
  const site = (process.argv[2] ?? 'http://localhost:3001').replace(/\/+$/, '');
  const chosen = await askPassword();
  if (chosen && chosen.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`The password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  const password = chosen || createToken().slice(0, 16);
  const { gateKey } = await setupAdmin(password);
  console.log(`
Open this link once on every device you use. Keep it secret:
  ${site}/api/admin/gate/${gateKey}

Password: ${chosen ? '(the one you typed)' : password}

At the first login the page shows a QR for Google Authenticator. Scan it with your phone.`);
}

main()
  .catch((err: Error) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
