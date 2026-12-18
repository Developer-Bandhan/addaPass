# AddaPass

QR loyalty card web app for small food shops. Requirements: [docs/SPEC.md](docs/SPEC.md). Build plan: [docs/PLAN.md](docs/PLAN.md).

## Run locally

Needs Node.js 22.12+ and PostgreSQL installed. Docker is not needed.

First time only:

```
cd backend
npm install
copy .env.example .env      (then fill in AUTH_SECRET and the VAPID keys)
npm run db:start
npm run db:migrate
npm run db:seed

cd ../frontend
npm install
copy .env.example .env.local
```

Every time:

```
cd backend
npm run dev           (also starts the database if it is not running)
```

In a second terminal:

```
cd frontend
npm run dev
```

Open http://localhost:3001 (customer: `/c`, shop owner: `/owner`, system check: `/status`)

After new code arrives, run `npm install` in both folders and `npm run db:migrate` in `backend`.

The project uses its own PostgreSQL in `.localdb` on port 5434 (user `postgres`, no password, this PC only).

## Admin panel

```
cd backend
npm run admin:setup                              (local)
npm run admin:setup -- https://your-site.com     (prints the link with the real address)
```

It prints a secret link and a password. Open the link once on every device you use; without it `/admin` shows "page not found". The first login shows a QR for Google Authenticator. Run it again if the link, the password or the phone is lost: the old ones stop working.

## Payments

`PAYMENT_PROVIDER` in `backend/.env` says how shop owners pay: `test` opens a payment window that takes no money, `none` turns online payment off and you enter payments in the admin panel. Prices, offers, free days and the extra days to pay are set in the admin panel under Payments. The server does not start in production with `test`, unless `ALLOW_TEST_PAYMENT=true`.

## Test on a phone (same Wi-Fi)

Run `ipconfig`, find the PC's IPv4 address (like 192.168.1.5) and open `http://192.168.1.5:3001` on the phone. Windows may ask to allow Node.js through the firewall. Open the counter page with this address too, or its QR will point to `localhost`, which a phone cannot open.

Without HTTPS the counter screen cannot stay on by itself. Camera and notifications in later steps also need HTTPS.

## Notifications

Make the keys once with `npx web-push generate-vapid-keys` in `backend` and put them in `.env`. Keep them: new keys turn notifications off for every customer.

They work on `http://localhost:3001` on the PC. A phone needs HTTPS. On Windows, Chrome must be allowed in Settings > System > Notifications, or nothing is shown.

## Useful backend commands

| Command | What it does |
|---|---|
| `npm test` | Runs the tests on a separate test database |
| `npm run db:reset` | Deletes all local data and loads the demo data again |
| `npm run db:stop` | Stops the local database |

Demo login: owner `9876543210`, OTP `1234`. Demo customers: `9000000001` to `9000000006`.
