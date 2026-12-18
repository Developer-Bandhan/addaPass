# AddaPass – Build Plan

What to build is in [SPEC.md](SPEC.md). This file holds the order and the progress.

**Rules**
- Do one step at a time, and only when the user asks for it.
- A step is done when everything under its "Check" has actually been run and works.
- After a step, update the status table and add a line to the log at the bottom.

## Status

| Step | What | Status |
|---|---|---|
| 1 | Project skeleton + database | Done (2026-12-15) |
| 2 | Owner login + shop setup | Done (2026-12-15) |
| 3 | Counter mode + rotating QR + poster | Done (2026-12-15) |
| 4 | Customer join, login + visit counting | Done (2026-12-15) |
| 5 | Customer card + redeem | Done (2026-12-15) |
| 6 | PWA + push notifications | Done (2026-12-15) |
| 7 | Full owner dashboard | Done (2026-12-15) |
| – | Admin panel | Done (2026-12-18) |
| – | Plans and payments, with a test payment | Done (2026-12-18). Real gateway: see "Later" |
| 8 | Final hardening + deploy | Not started. Security list is open: see "Security: not fixed yet" in step 8 |

## Folder structure

```
backend/                 Express API (TypeScript)
  src/
    server.ts            starts the server
    app.ts               Express app: middleware + all module routes
    config/              env validation, constants
    database/
      index.ts           the single shared Sequelize instance
      associations.ts    links between models
      migrations/        sequelize-cli migrations
      seeders/
    modules/             one folder per feature
      otp/               OTP interface + static provider
      owners/            owner login, sessions
      shops/             shop create/edit, settings
      counter/           counter devices, rotating QR
      customers/         join, login, devices
      visits/            memberships, visit counting, pending visits, adjustments
      redemptions/
      notifications/     offers, push subscriptions, sender, opens
      dashboard/         today's numbers, customer list, export
      admin/             admin login, numbers of all shops
      billing/           plans, offers, payments, what stops without a plan
      uploads/           logo and offer images
    middleware/          auth, rate limit, validate, error handler
    utils/               shared helpers: tokens, phone, time, errors
  scripts/               local database start/stop/reset
  tests/
frontend/                Next.js app (TypeScript, Tailwind)
  src/
    app/                 /owner, /counter, /v/[shopId], /s/[shopId], /c, /admin
    proxy.ts             hides /admin from everyone else
    components/
    lib/                 API client, helpers
  public/                manifest, service worker, icons
docs/                    SPEC.md, PLAN.md
.localdb/                local PostgreSQL data (not in git)
```

### Backend module rules

Files inside a module (create only the ones it needs), e.g. `modules/shops/`:

```
shop.routes.ts       URLs + middleware, nothing else
shop.controller.ts   reads the request, calls the service, sends the response
shop.service.ts      business logic and DB transactions
shop.validation.ts   zod schemas
shop.model.ts        Sequelize model(s) owned by this module
```

- Request path: routes -> validation -> controller -> service -> model.
- Controllers contain no database queries or business rules. Services do not use `req` or `res`.
- A module uses another module through its service. When both must be in one transaction, the transaction is passed as an argument.
- Code goes in `utils/` only when more than one module uses it.

Local ports: frontend 3001, backend 4000, PostgreSQL 5434 (3000, 5432 and 5433 are used by other things on this PC). How to run: README.md.

## Step 1 – Project skeleton + database

- `backend` and `frontend` projects, local database script, `.env.example` files, `.gitignore`
- Express app with health check, error handling and env validation
- Next.js with Tailwind, and the `/api/*` rewrite to Express
- All tables from the spec as migrations, with models and associations
- Seed: one demo owner + shop, several test customers

**Check:** migrations run up and down on an empty database; seed works; a frontend page shows the backend and database health.

## Step 2 – Owner login + shop setup

- OTP interface with the static provider and the production guard
- Owner login/signup by mobile number, DB session, logout
- Rate limiting for OTP endpoints
- Create/edit shop form with logo upload
- Simple dashboard home (real numbers come in step 7)

**Check:** new owner can sign up and create a shop; wrong OTP fails; repeated tries are blocked; one owner cannot read or edit another owner's shop.

## Step 3 – Counter mode + rotating QR + poster

- QR token create/verify service
- Counter device registration, its own cookie, revoke (basic list in settings)
- Full-screen counter page: 30-second refresh, wake lock, offline reconnect
- Printable poster page with the `/s/{shopId}` QR

**Check:** QR changes every 30 seconds; current and previous tokens pass, older and tampered ones fail; a revoked device stops getting tokens; `qr_secret` is in no API response.

## Step 4 – Customer join, login + visit counting

- `/v/[shopId]` page, join form with the warning box, pending visit (10 minutes)
- New number joins without OTP; existing number needs OTP and keeps its counts
- Customer login by mobile number at `/c` (minimal page for now)
- Visit counting with row lock and visit gap; one-tap join for another shop
- `/s/[shopId]`: view or join, no visit
- Stamp/progress UI

**Check:** first scan gives 1/5; second scan inside the gap is not counted; many simultaneous scans count once; old QR fails; an existing number on a new browser keeps its count; a poster scan never adds a visit. The counting rules have automated tests.

## Step 5 – Customer card + redeem

- Full `/c` page: all shops, stamps, Call / Maps / WhatsApp buttons
- Redeem with in-page camera scanner
- Green redeem screen: live clock, animation, 5-minute countdown

**Check:** redeem is impossible below the required count or without a fresh QR; two simultaneous redeems give one reward; count resets to 0; reloading the green screen keeps the original countdown. The redeem rules have automated tests.

## Step 6 – PWA + push notifications

- Manifest, icons, service worker, iPhone "Add to Home Screen" help
- Permission prompt after the first count, on/off toggle in `/c`
- "Send offer" page: three audiences, weekly limit
- Background batch sender, dead subscription cleanup, automatic notifications
- Open tracking and the 48-hour visit link

**Check:** a push arrives in a real browser and opens the right card; the third manual send in 7 days is blocked; non-members get nothing; opens and resulting visits are recorded.

## Step 7 – Full owner dashboard

- Today's numbers (Asia/Kolkata day)
- Customer list: search, pagination, WhatsApp button, +1/-1 adjust with reason
- Notification history with results
- CSV and vCard export
- Settings: regenerate QR secret, full counter device management

**Check:** numbers match the database; exports open in Excel and phone contacts; adjustments are logged; regenerating the secret kills old QRs at once.

## Step 8 – Final hardening + deploy

- Rate limits and owner_id checks reviewed on every endpoint
- Client IP correct behind the Next.js and hosting proxies (per-IP limits depend on it). Next.js passes on X-Forwarded-For but does not add it, so the hosting proxy must set it; locally every visitor counts as one IP. Check `TRUST_PROXY_HOPS`.
- Real SMS OTP provider in place of the static OTP (the user chooses the provider)
- Docker and CI/CD, if the user wants them (postponed on 2026-12-15)
- Own VAPID keys and a real `VAPID_SUBJECT` contact for production; run only one copy of the backend, because offers are sent from inside it
- Run `admin:setup` on the live database with the real address, and open the link over HTTPS
- Payments: `PAYMENT_PROVIDER=none` (the admin enters payments) or a real gateway. Production does not start with the test payment, because shops could renew for free
- Production builds, persistent volume for uploads
- README with local setup and Railway/Render deployment

### Security: not fixed yet

From the security review of 2026-12-15. On 2026-12-17 the user decided to fix these later. When the user asks what is left for security, answer from this list, and tick an item only after it is fixed and tested. **The app must not go live before the High items and the X-Forwarded-For item are done.**

- Needs the SMS provider, so do these together: the static OTP, and the OTP for joining. The limits for wrong codes and sent SMS belong to the same work.
- Needs no SMS, can be done at any time: all the other items.


- [ ] High: static OTP (see above). Also, NODE_ENV defaults to development, which allows the static OTP and cookies without Secure. Production must not start by accident in that mode.
- [ ] High: a 4-digit OTP allows 480 guesses a day per number (5 per 15 minutes), about 5% chance a day. Add a daily limit for wrong codes and for sent SMS.
- [ ] High (user plan, 2026-12-18: with the SMS provider, every login and every join sends an OTP; then also limit SMS per number per day and for the whole app per day, because a faked IP could run up the SMS bill): joining needs no OTP, so a stranger can register someone's number first and stay logged in after the real person logs in with OTP, and can redeem. The first OTP login must end sessions that were never verified.
- [ ] Medium: API responses have no Cache-Control. A CDN could store customers.csv and give it to others. Send no-store for everything except uploads.
- [x] Medium: one device can save unlimited push subscriptions, which slows down sending. Keep one per device. Fixed 2026-12-18: subscribing deletes the device's older ones.
- [ ] Medium: X-Forwarded-For can be faked when no hosting proxy sets it, which avoids the per-IP limits. **Decided (user, 2026-12-18): fix at deploy time.** Code then: TRUST_PROXY_HOPS required in production (env.ts); only Next.js may call the backend (a secret key header that Next.js adds and the backend checks, or HOST=127.0.0.1 on one server); a test with a faked header; README values per host. On the live site, send a fake header once and check the limits.
- [ ] Low: pages have no X-Frame-Options, CSP, nosniff or Referrer-Policy, and show X-Powered-By.
- [x] Low: no "log out on all devices" for owners. Fixed 2026-12-18 in the admin panel only, by the user's choice (see log).
- [ ] Low: a signup token works more than once within 15 minutes; unused uploads are never deleted.
- Known and accepted (user, 2026-12-17): a customer can give a picture of the ticket QR to a friend. The item is still given only once.
- npm audit: uuid (moderate, through sequelize). Sequelize does not use the affected functions, so nothing to do.

**Check:** the whole customer journey works on a real Android phone and an iPhone over HTTPS.

## Later: real payment gateway

The test payment stands in for it. To add one (Razorpay, PhonePe, …):

- Backend: a new provider next to `test-payment.provider.ts` that implements `PaymentProvider`, its name in `PAYMENT_PROVIDER` (config/env.ts), and a webhook that calls `completePayment`, for people who close the page after paying.
- `isPaid` must check the signature or ask the gateway. Never trust the browser.
- With a real gateway, a pending payment may be paid later. `completePayment` now makes it "failed" for good when the window closes without payment.
- `completePayment` asks the gateway while the shop is locked. Move that call out of the transaction.
- Frontend: its window in components/owner/payment-window.tsx.

## Log

- 2026-12-15: Spec and plan written. No code yet.
- 2026-12-15: Backend changed to a modular, feature-based folder structure (user request).
- 2026-12-15: OTP is 4 digits. Docker and CI/CD postponed; local development uses the installed PostgreSQL 18 (user request).
- 2026-12-15: Step 1 done. All 14 tables, models, demo data, health page. Checked: migrations up and down, seed, 23 backend tests, frontend build, status page with the database up and down.
- 2026-12-15: Step 2 done. Static OTP is 1234 (`STATIC_OTP` in backend/.env). A new number verifies its OTP first, then gives a name. Backend rate limits: 5 wrong OTPs or 5 OTP requests per number in 15 minutes. The health page moved to /status. Checked: 53 backend tests (login, limits, owner isolation, uploads, production guard) and the full owner flow in Chrome at phone size.
- 2026-12-15: Step 3 done. Counter page `/counter`, start and stop devices at `/owner/counter`, poster at `/owner/poster`. Step 4 must check scans with `isQrTokenValid` in modules/counter/qr-token.service.ts. The QR uses the address the page was opened with, so there is no app URL setting. Until step 4, scanning opens a 404 page because `/v` and `/s` do not exist yet. Checked: 62 backend tests, and in Chrome: QR decoded from the screen, change after 30 seconds, offline and reconnect, stop from another device, poster on one A4 page.
- 2026-12-15: Step 4 done. Pages `/v/[shopId]`, `/s/[shopId]`, `/c`. Counting is in modules/visits/visit.service.ts (`addVisit`, always called inside a transaction). The 10-minute scan is kept in the `vc_pending` cookie. The notification permission question after the first visit and `visits.notification_id` belong to step 6. Checked: 83 backend tests (gap, 15 scans at once, expired QR, double registration, poster) and the full customer journey in Chrome at phone size.
- 2026-12-15: Step 5 done. Pages `/c/redeem/[shopId]` (camera) and `/c/free/[redemptionId]` (green screen). Backend in modules/redemptions; the card is emptied by `takeFullCard` in modules/visits/membership.service.ts. Checked: 90 backend tests (10 redeems at once give one item) and, in Chrome with a simulated camera: poster and old QR refused, redeem, clock, reload, expiry, and the route without a camera. Not yet tested on a real phone camera.
- 2026-12-15: Step 6 done. Backend in modules/notifications (sender.service.ts sends in the background and continues after a restart). Pages `/owner/offers` and `/c/offer/[notificationId]`, service worker public/sw.js. web-push 4 is ESM: use named imports, the default import is undefined. Next.js keeps visited pages in memory (cacheComponents), so reset busy states after navigating and use a full page load at login and logout. Checked: 123 backend tests and real delivery through Google's push service in Chrome. Not checked: tapping the notification (this PC has Chrome notifications off in Windows) and a real iPhone.
- 2026-12-15: Step 7 done. Page `/owner/customers`; today's numbers on `/owner`, offer results on `/owner/offers`, new QR secret on `/owner/settings`. Backend in modules/dashboard; the count change is `adjustCount` in modules/visits/adjustment.service.ts. Checked: 134 backend tests (Indian midnight, owner isolation, parallel -1 taps, CSV formulas) and the full flow in Chrome: numbers against the database, search, pages, +1/-1, both downloads, old QR refused and the counter showing the new one within 30 seconds. Not checked: opening the files in Excel and in a phone's contacts app, and WhatsApp itself.
- 2026-12-15: Security review done (step 8, first point): code of every endpoint read and attacks tried on the running app. Findings are listed under step 8. No code changed.
- 2026-12-15: Messages are toasts now (react-hot-toast, user request). Use `showError` and `showSuccess` from frontend/src/lib/notify.ts for anything that happens after a tap, and `LoadFailed` in place of content that could not be loaded. The old `Message` box is removed. The user redesigned the owner login page (brand mark, OTP boxes).
- 2026-12-15: The device name field on `/owner/counter` is gone (user request). `deviceName()` in frontend/src/lib/device-name.ts fills it in.
- 2026-12-15: The page `/owner/counter` is removed (user request). The dashboard button (`open-counter.tsx`) starts counter mode directly, and the device list moved to `/owner/settings` (`counter-phones.tsx`).
- 2026-12-15: Starting counter mode no longer logs the owner out, and full screen no longer starts by itself (user decisions). The counter screen has "Back to dashboard".
- 2026-12-15: The counter screen fits every screen without scrolling (user request): the QR takes the space that is left. Uses the `short`, `tiny` and `sideways` variants in globals.css. Checked at 14 screen sizes.
- 2026-12-16: The QR on the counter screen is smaller, 75% of the card width (user request).
- 2026-12-16: Counter screen on phones: top bar at the top, buttons at the bottom, the QR card fills the space between (user request).
- 2026-12-16: `npm run dev` in backend starts the local database by itself (script `predev`), because it stops at every PC shutdown.
- 2026-12-16: The round button on the counter screen changes the QR at once (user request). Every `createQrToken` call now gives a different token (window.nonce.signature).
- 2026-12-16: Customers page redesigned from the user's picture. Filter and sort are new (backend too). The bottom bar (`bottom-nav.tsx`) is on this page only. Icons: components/ui/icon.tsx.
- 2026-12-16: The "Phone contacts (vCard)" button on the Customers page is commented out in customer-list.tsx (user request). The backend route `customers.vcf` is kept and still tested.
- 2026-12-16: The bottom bar on the Customers page is removed (user request).
- 2026-12-16: The wall poster has no QR any more and is redesigned as an offer poster (user request). The old QR is commented out in poster.tsx; `/s/[shopId]` stays.
- 2026-12-16: Wall poster redesigned again from the user's picture (poster.tsx, public/poster/momo.webp cut from that picture). It prints edge to edge (`@page margin: 0`). Momo shops get the momo picture, others a symbol; "Use my photo" puts in an own photo for this print only, it is not saved.
- 2026-12-16: Join page redesigned; the mobile number is typed once and shown back in big digits (user request). `confirmPhone` is gone from the API too. All customer pages have the brand mark on top.
- 2026-12-16: The page after a scan (visit-result.tsx) is redesigned with the dark loyalty card (loyalty-card.tsx, also used on the join page) and shows the time left until the next visit counts (next-visit.tsx).
- 2026-12-16: "Already counted" shows only the shop's fixed gap, no countdown and no clock time (user decision). The API sends `visitGapMinutes` in place of `nextVisitAt`.
- 2026-12-16: The free item screen is redesigned (user request): white ticket, round clock with a ring for the time left, moving dots in place of the stripes.
- 2026-12-16: Free item screen: turning light rays in place of the dots, and no digital clock under the round one (user request).
- 2026-12-16: Free item screen: the background is plain green (user request). The second hand and the countdown are what moves.
- 2026-12-16: Free item screen: white background, the same as the ticket (user request).
- 2026-12-16: Free item screen: dark background with a soft brown glow, from the user's picture. The ticket and clock stay as they were.
- 2026-12-16: My cards (`/c`) redesigned (user request) with the dark LoyaltyCard, which now takes `subtitle`, `footer` and `isHighlighted`. Ready cards come first with a yellow border. The last visit shows the date only. The same card is on the offer page and after joining from `/s/[shopId]`.
- 2026-12-16: My cards: fewer colours (user: yellow with orange looks ugly). White on dark, orange only for the free item button. `StampCard` is its own card again; LoyaltyCard (join, visit result) is as it was before.
- 2026-12-16: My cards: `StampCard` looks like a ticket now: the free item in big letters, stamps joined by a line, a torn line above Call / WhatsApp / Map. Same few colours.
- 2026-12-16: My cards with many shops (user request): `card-list.tsx` shows short rows from 3 cards on (tap opens the full StampCard) and a search box from 6 on.
- 2026-12-16: My cards: Log out is beside the logo (`action` of CustomerShell) and the notification switch is beside the title, so it stays on top with many cards (user request).
- 2026-12-17: Redeem page redesigned (user request): dark card with the free item and the camera, four corners in place of the box, no yellow. A card that is not full shows the StampCard.
- 2026-12-17: One way to redeem (user decision): `/c/redeem/[shopId]` redirects to `/c`, and the ready card says to scan the counter QR with the phone camera. redeem-page.tsx, qr-scanner.tsx and jsqr are kept but not used.
- 2026-12-17: Customer login redesigned (user request) as a ticket: dark top with stamps, white form below. OtpForm (also used when joining) has the 4 boxes of the owner login and waits 30 seconds before "Send OTP again".
- 2026-12-17: Customer login: no card any more (user: a card has no meaning on a login page). Plain page with a big number field.
- 2026-12-17: Customer pages are smaller (user: everything is too big for a phone). Scale: page title 20px, text 13 to 15px, buttons 44px high with 15px text (ui/button.tsx, so owner pages too). Inputs stay at 16px: below that, iPhones zoom in. The free item ticket and the counter screen stay big, they are read from a distance.
- 2026-12-17: OTP boxes are 48px squares, not as wide as the page (user request). Owner and customer login.
- 2026-12-17: OTP step of the customer is centred: heading, number, boxes (user request). The heading is in OtpForm, so joining has it too.
- 2026-12-17: Customer login: number and OTP are on one page (user request). The OTP boxes open under the number, and changing the number closes them.
- 2026-12-17: Customer login opens the OTP boxes with an animation (user request): `motion` (Framer Motion), loaded with LazyMotion. Sending and checking the OTP is in hooks/use-otp.ts, shared with OtpForm.
- 2026-12-17: Animations in the whole app (user request). One set of tools: components/ui/motion.tsx (`Reveal` opens and closes, `SmoothHeight` for a box whose content changes) and the classes `stagger`, `animate-rise`, `animate-fade`, `animate-pop` in globals.css. They are off when the phone asks for less motion, and in print.
- 2026-12-17: My cards: a tapped row grows into the card itself, with the logo, name and count in place (user request). StampCard and CardRow share `CardDetails`.
- 2026-12-17: My cards: removed the thin line that closed the round side cuts of an opened card (it was the border of the row).
- 2026-12-17: New home page that shows the features with the real screens of the app (user request): a card to try out (components/home/card-demo.tsx, no server calls), counter QR, free item ticket, offers, customer list, customer cards, small features, three steps. All names and numbers on it are examples. RoundClock moved to its own file; `rise-in-view` in globals.css shows parts while scrolling.
- 2026-12-17: Browser alerts replaced by components/ui/confirm-dialog.tsx in counter-phones, qr-security and send-offer (user request).
- 2026-12-17: Visit result page in the My cards design, without orange (user request): `StampCard` has a `footer`, which holds the Redeem button under the tear line. Redeem is confirmed in ConfirmDialog. LoyaltyCard is now only used in the join form.
- 2026-12-17: Free item tickets have no time limit any more, and two ways to confirm the item: scan or tap (user request, SPEC Flow 4). Migration `20261217000010-add-redeem-modes`, routes `/api/redemptions/:id/give` and `/api/shops/:shopId/redemptions/:id`, owner page `/owner/free/[ticketId]`, switch `redeem-mode-switch.tsx` in Edit shop, login returns to the scanned ticket. "Free items" of today counts given items. Local database migrated; 142 backend tests pass. Open: collect feedback from shops, then keep one mode.
- 2026-12-17: The open security items are postponed by the user. The list in step 8 now says which ones need SMS and which must be done before going live. No code changed.
- 2026-12-17: The app is now called AddaPass (it was VisitCard, user request), with a new logo: a tea cup with the side cuts and tear line of a ticket. The drawing is in components/ui/brand-mark.tsx (`LogoMark`); the PNG icons in app/ and public/icons/ are made from it. Database names, package names and cookie names still say visitcard / vc_: changing them would only break local data and logins.
- 2026-12-18: Admin panel `/admin` (user request, SPEC "Admin panel"), only for reading; payment is not built. Backend in modules/admin, migration `20261218000011-create-admins`, login made by `npm run admin:setup`. Pages in app/admin, components/admin, hidden by src/proxy.ts. `DataList` is a table from tablet size and blocks on phones. Checked: 156 backend tests; in Chrome the link, login, search, filters, pages and log out; no sideways scrolling at 320, 390, 768, 1024 and 1440 px, up to 1024 px also with very long names; `next build`; in production mode every /admin address gives 404 without the link. Not checked: a real authenticator app and a real phone. Known: a 404 from /admin has the extra header `x-middleware-rewrite`, so an expert can tell that something is there.
- 2026-12-18: Admin panel shows who got a free item with the filter "Got a free item" in the member and customer lists (user request; a separate list was tried and removed). Numbers on Overview open the list behind them. The address `/admin/customers?filter=free_item` opens the filtered list.
- 2026-12-18: Plans and payments (user request, SPEC "Plans and payments"). Backend in modules/billing, migration `20261218000012-create-billing`. What stops is decided by `requirePlan` and `requireOpenCard` in subscription.service.ts. Pages `/owner/plan`, `/admin/payments`, `/admin/payments/setup`, prices on the home page. Checked: 177 backend tests (who can pay, parallel payments, discounts, what stops and what does not, undo), `next build`, and in Chrome: test payment paid and cancelled, codes, reminders, stopped shop for a member and a stranger, all admin forms, no sideways scrolling from 320 to 1440px. Not checked: real phones. Test data was removed.
- 2026-12-18: Owner pages have one header (user request): a round back arrow left of the title, `PageHeader` in components/owner/page-header.tsx (it was back-link.tsx). Used on Plan and payments, Customers, Wall poster, Send offer and Edit shop.
- 2026-12-18: Every back link is the round arrow left of the title now (user request): `BackButton` in components/ui/back-button.tsx. Also in the admin panel (one shop, one customer, Prices and offers) and on the scanned ticket page (title "Free item ticket"). The counter screen keeps the arrow in its top bar; the "Back to dashboard" button at the bottom is gone, the arrow shows there only on very short screens where the top bar is hidden.
- 2026-12-18: "Visits needed" in the shop form is a stepper with minus and plus in place of the browser dropdown (user request), with the stamps of the card below it: components/owner/visit-stepper.tsx. 2 to 20 visits, as before.
- 2026-12-18: Smaller gifts on the way (user request, SPEC "Smaller gifts on the way"): up to 2 gifts before the free item, and up to 30 visits. Migration `20261218000013-add-reward-steps`; the rules are in backend modules/visits/reward-steps.ts and the same in frontend lib/rewards.ts. Owner form components/owner/gift-steps.tsx. Checked: 189 backend tests (order, nothing lost, taps at once, filters, alerts), `next build`, and in Chrome: saving gifts, customer cards at 4, 5 and 7 visits, the poster, 320px. Demo data was set back.
- 2026-12-18: The shop form has a switch "Single reward" / "Multiple rewards" in place of the free item plus a separate "Smaller gifts" list (user request: it was too hard to follow). Multiple rewards is one list, components/owner/reward-list.tsx; gift-steps.tsx is gone. Nothing changed in the backend. Checked: tsc, eslint, and in Chrome: both modes, adding a reward, saving (DB right), reload opens in Multiple, 320px without sideways scrolling. Demo data was set back.
- 2026-12-18: Multiple rewards: up to 10 per card (was 3), still up to 30 visits (user request: rewards at 5, 10, 15 … 30, the same item allowed). MAX_EXTRA_REWARDS = 9 in backend reward-steps.ts and frontend lib/rewards.ts. A new reward goes after the last one with the same gap. Checked: 190 backend tests (new: a reward every 5 visits up to 30), tsc, eslint, Chrome: 5 / 10 / 30 saved right, 320px. Demo data was set back.
- 2026-12-18: Multiple rewards look new (user request): a timeline, each reward a gift circle, "Visit N" with small minus and plus, and the name below; the card preview and the boxes are gone. Checked in Chrome at 390 and 320px, no sideways scrolling.
- 2026-12-18: Customer card stamps over 10 visits come in as few rows of up to 8 as fit, filled evenly (15 is 8 + 7, 30 is 8 + 8 + 8 + 6), so the gap between stamps is smaller (user request). components/customer/stamp-card.tsx. Checked in Chrome at 390 and 320px with 15 and 30 visits.
- 2026-12-18: Own dropdown in place of the browser select everywhere (user request): components/ui/dropdown.tsx, used by SelectPill (owner Customers; admin Shops, Customers, Activity, Payments, shop members) and the admin SelectField ("Paid by", "Discount in"). A list with a tick on the chosen one, opens below or above, arrow keys, Enter, Escape, a tap outside or scrolling closes it. A filter that is not the default makes the pill dark. Checked in Chrome: tap and keys, 390 and 320px, admin at 1280px.
- 2026-12-18: Log out on other phones (user request, security list). Owner: "Logged in phones" at the end of Edit shop (components/owner/other-phones.tsx), routes GET /api/owners/me/other-phones and POST /api/owners/me/other-phones/logout. Admin: the Log out button asks first and can also end the logins on the admin's other devices (admin-logout.tsx, POST /api/admin/logout-others); one shop shows "Owner logged in on N phones" with Log out (owner-logins.tsx, POST /api/admin/shops/:shopId/logout-owner, noted in the activity). Checked: tests/logout.test.ts (5), tsc, eslint, Chrome screenshots of the three places.
- 2026-12-18: The owner's "Logged in phones" in Edit shop is gone again (user request): logging out on other phones is only in the admin panel. Its routes /api/owners/me/other-phones were removed too.
- 2026-12-18: Offer limits and muting one shop (user request, SPEC Flow 5). Migration `20261218000014-offer-limits` (offer_settings; shops.offers_per_month, offers_per_day, extra_offers, offers_stopped; notifications.is_extra; memberships.notifications_off). Rules in notifications/offer.service.ts; admin in admin-offers.service.ts and /api/admin/offers; customer PUT /api/cards/:shopId/notifications. Pages: owner Send offer card, customer bell on each card, admin Shops → Offer limits (/admin/offer-limits) and an Offers panel on a shop. Checked: 203 backend tests (new: day and 30-day limits, extra, own limits, stopped, muting, one subscription per device, admin routes), tsc, eslint, Chrome: all pages at 390px, 320px without sideways scrolling, bell and admin save. Demo data was set back.
- 2026-12-18: "No limit" for offers (user request): migration `20261218000015-unlimited-offers` (offer_settings.unlimited, shops.offers_unlimited). One switch on /admin/offer-limits, saved at once; "No limit for this shop" in a shop's Offers panel. The owner sees "No limit: send offers any time". Checked: 41 tests of notifications and offer limits (new: no limit for all, for one shop, stopped still wins), tsc, eslint, Chrome: switch on and off, owner page, shop panel.
- 2026-12-18: Send offer page redesign (user request, UI only): a white limit card with one block per offer left (a bar above 12), two numbered steps (Write your offer, Choose who gets it), one calm list for "Send to" with the day choice inside it, a notification preview, "Reaches N" above the button, and "Past offers" with plain number tiles and the open rate. No more orange/sky/purple colours. Missing quota numbers show 0, not NaN. Checked: tsc, eslint, Chrome 390px and 320px (no sideways scroll), normal, extra and stopped states.
- 2026-12-18: Automatic messages (user request, SPEC Flow 5): "Only 2 visits to go!" alert added to the reward reminders (for all shops), and the owner's "We miss you" message. Migration `20261218000016-comeback-alerts` (shops.comeback_days/title/body; memberships.comeback_sent_at, comeback_notification_id; audience "comeback" allowed). notifications/comeback.service.ts checks every 10 minutes from 10 am to 8 pm India time (started in server.ts); GET/PUT /api/shops/:shopId/notifications/comeback. Owner: "Automatic messages" card on Send offer; history shows "Reward reminders" and "We miss you" apart. Checked: 212 backend tests (new tests/comeback.test.ts: setting, once per absence, again after a new visit, muted/no push/off/stopped, not counted as offer, history), tsc, eslint. Browser check not done: the dev servers were off (the PC had restarted; the local DB was started again with npm run db:start).
- 2026-12-18: Owners control the reward alerts (user request, SPEC Flow 5): migration `20261218000017-reward-alert-texts` (shops.reward_alerts JSONB). notifications/reward-alerts.service.ts; GET/PUT /api/shops/:shopId/notifications/reward-alerts. "2 visits left" and "1 visit left" can be turned off; all three texts can be changed, with {reward}; "Reward is ready" is always on. Owner UI: "Reward reminders" row in Automatic messages opens the three alerts; one Save for the card. Checked: 214 backend tests (new: ready-made alerts, own shop only, turned off and own texts, ready stays on), tsc, eslint. Browser check not done: the dev servers were off.
