# AddaPass – Product Spec

QR-based loyalty card system for small food shops in India (momo stalls, tea stalls, etc.). Customers scan a QR at the counter on every visit; after N visits they get a free item. Owners collect customer contacts and send web push notifications about offers.

This is the owner's original brief with their later changes merged in. Build order and progress are in [PLAN.md](PLAN.md).

## Changes from the original brief

| Original | Now |
|---|---|
| Next.js full-stack | Next.js frontend + separate Express (Node) backend |
| Owner login: email + password (bcrypt) | Owner login: mobile number + OTP |
| Firebase Phone OTP | Removed. Static fixed OTP for now, real SMS provider later |
| Customer login not described | Customers also log in with their mobile number |
| Bengali by default, English toggle | English only, no toggle |
| App name VisitCard | AddaPass (user decision, 2026-12-17) |

Items marked **[decided]** below were not in the brief. They fill a gap in it, and the owner can change them.

## Tech stack

- Frontend: Next.js (App Router, TypeScript), Tailwind CSS, mobile-first
- Backend: Node.js + Express (TypeScript)
- Database: PostgreSQL with Sequelize (`sequelize` + `pg`)
  - sequelize-cli migrations; never `sync({ alter: true })`
  - Models with associations, indexes and constraints
  - One shared Sequelize instance with a configured connection pool
- Web push: `web-push` with VAPID keys (no Firebase Cloud Messaging)
- PWA: manifest + service worker, so iPhone users can "Add to Home Screen" and receive push
- Validation: zod on every input
- Deploy: Railway or Render, long-running Node servers + managed PostgreSQL, HTTPS required
- Times stored in UTC (TIMESTAMPTZ), displayed in Asia/Kolkata. "Today" means the Asia/Kolkata day.
- UI text: English only, very simple words
- Error and success messages are toasts (react-hot-toast) at the top, never boxes inside the page. The wrong field also gets a red border.
- Questions before an important action (stop a counter phone, new QR code, send offer) are asked in our own dialog (`ConfirmDialog`), never in a browser alert (user decision, 2026-12-17).

**[decided]** The browser only talks to the Next.js origin. Next.js rewrites `/api/*` to Express, so cookies stay first-party and CORS is not needed. Only the backend touches the database.

## Roles

1. **Owner** – logs in to the dashboard
2. **Counter device** – an old phone/tablet at the shop showing the rotating QR
3. **Customer** – no app install, uses the mobile browser

## Login and OTP

- Phone numbers: 10-digit Indian, start with 6-9, stored as 10 digits.
- Owner: enter mobile number -> enter OTP -> logged in. A new number is asked for a name, then creates the owner.
- Customer: see Flow 2. A customer can also log in from `/c` with mobile number + OTP.
- The OTP is 4 digits. For now it is a fixed value from `STATIC_OTP`. It is checked only on the server and never sent to the browser.
- OTP sits behind one small interface (`sendOtp(phone)`, `verifyOtp(phone, code)`), so a real SMS provider can replace it without touching the flows.
- **Static OTP is for development only.** Anyone who knows the code can log in as any owner and see all their customers' phone numbers. The backend refuses to start with `NODE_ENV=production` while the static provider is active, unless `ALLOW_STATIC_OTP=true` is set on purpose.
- Sessions: random token in an httpOnly, secure, SameSite=Lax cookie; only its hash is stored in the DB. Owner, customer and counter device use separate cookies.

## Database tables

- **owners**: id (UUID), phone (unique), name, created_at
- **owner_sessions**: id, owner_id (FK), token_hash, expires_at, created_at
- **shops**: id (UUID), owner_id (FK), name, logo_url, phone, maps_url, reward_text, visits_required (int, default 5, **[decided]** 2 to 30), extra_rewards (JSONB, smaller gifts, see "Smaller gifts on the way"), visit_gap_minutes (int, default 30), redeem_mode (scan or tap), qr_secret, created_at, updated_at
- **counter_devices**: id, shop_id (FK), token_hash, name, last_seen_at, revoked_at
- **customers**: id (UUID), phone (unique), name, created_at
- **customer_devices**: id, customer_id (FK), session_token_hash, user_agent, last_seen_at, created_at
- **memberships**: id, shop_id (FK), customer_id (FK), current_count, total_visits, total_redeemed, last_visit_at, joined_at; UNIQUE(shop_id, customer_id); index (shop_id, last_visit_at)
- **visits**: id, shop_id (FK), customer_id (FK), notification_id (FK, nullable), created_at; index (shop_id, created_at)
- **redemptions**: id, shop_id (FK), customer_id (FK), status (active, given, expired), created_at, given_at, given_mode, expires_at (only old tickets)
- **push_subscriptions**: id, customer_device_id (FK), endpoint (unique), p256dh, auth, enabled, created_at
- **notifications**: id, shop_id (FK), title, body, image_url, audience, is_automatic, sent_count, opened_count, created_at
- **count_adjustments**: id, shop_id, customer_id, owner_id, delta, reason, created_at

**[decided]** Additions the flows need:

- **pending_visits**: id, shop_id (FK), token_hash, expires_at, used_at, created_at – the 10-minute join window in Flow 2
- **notification_opens**: id, notification_id (FK), customer_id (FK), opened_at; UNIQUE(notification_id, customer_id) – needed for the 48-hour rule in Flow 3 and for counting each open once
- **notifications** also gets `status` and `audience_days`, so a background send can resume after a restart
- The rate limiter keeps its own table (rate-limiter-flexible, Postgres store)

## Flow 1: Owner setup

- Owner logs in with mobile number and creates a shop: name, logo, phone, Google Maps link, reward text, visits required, visit gap minutes (default 30; 1 to 1440 minutes).
- **[decided]** The database allows several shops per owner; the first version's UI handles one.
- "Start Counter Mode" on the counter device registers a counter_device with its own long-lived token (revocable from the dashboard) and opens a full-screen page showing:
  - Shop name and logo
  - Big QR code, refreshed every 30 seconds
  - Text: "Scan when you pay – after {visits_required} visits get {reward_text} FREE 🎉"
  - Screen kept awake (Wake Lock API), auto-reconnect if offline
- **[decided]** "Open Counter QR" on the dashboard starts counter mode with one tap. There is no page in between, and full screen starts only with the "Full screen" button on the QR screen. The list of counter devices with Stop is in Edit shop.
- **[decided]** The owner never types a device name. The app saves the kind of device (like "Android phone"), and the list with Stop appears only when there is a counter device.
- Starting counter mode does not log the owner out (user decision, 2026-12-15). The QR keeps working after the owner logs out by hand, so a phone that staff use can stay at `/counter` without a login.
- Printable wall poster that advertises the offer: shop name, free item, food picture (or the owner's own photo), stamp picture, three steps, shop number. **[decided]** It has no QR (user decision, 2026-12-16): the old static QR only joined or showed the card, and a second QR confuses customers. Its code is commented out in poster.tsx, and `/s/{shopId}` still works for posters printed earlier.

## Rotating QR (anti-fraud)

- QR encodes `/v/{shopId}?t={token}`
- token = time window + random part + HMAC-SHA256(shopId + timeWindow + random part, shop.qr_secret), generated by the server. The counter page fetches a new one every 30 seconds using its counter device token.
- **[decided]** The round button at the top right of the counter screen changes the QR at once (user request, 2026-12-16). The earlier QR is not cancelled; it expires by its own time as usual, so a customer who is just scanning it is not refused.
- The server accepts only the current or previous 30-second window (max ~60 seconds old). Otherwise: "This QR is expired. Please scan the QR on the counter."
- **[decided]** Opening `/v/...` does not count a visit by itself; the page sends a POST. Link previews and prefetching therefore cannot add visits.

## Flow 2: New customer

- Customer scans the counter QR -> `/v/{shopId}?t=...`
- No session on the device: show the join form with Name and Phone number. **[decided]** The number is typed only once (user decision, 2026-12-16).
- Yellow box under the phone field: "⚠️ Your visits are saved with this number. Please enter it correctly." Once the number is complete, the box shows it in big digits: "Is this number correct? +91 98765 43210".
- Validate: 10 digits, starts with 6-9.
- Phone does NOT exist: in one DB transaction create customer, customer_device session, membership and first visit (count = 1). No OTP.
- Phone ALREADY exists: ask for OTP. If correct, attach this device to the existing customer and keep the old counts. Show: "This number is already registered. Verify with OTP, or check your number."
- The scan is still honored after join/OTP if the join started within 10 minutes of scanning (server-side pending visit, usable once).
- After the first count show "✅ 1/5", then ask "Get offers and free item alerts? 🔔 Allow". Request push permission only at this moment, never on page load. Save the subscription.

## Flow 3: Returning visit

- Device has a session -> scanning the counter QR adds a visit instantly.
- Transaction with SELECT ... FOR UPDATE on the membership row prevents double counting.
- last_visit_at within visit_gap_minutes: do NOT add. Show "Already counted" and always the same text with the shop's gap: "Next visit counts 30 minutes after your last visit". **[decided]** Never show the time left or the clock time, and do not send it to the browser: people would wait in the shop for another visit (user decision, 2026-12-16).
- Otherwise add the visit and show "✅ 3/5 – 2 more visits for {reward_text} FREE" with stamps/progress.
- One customer account can join many shops; joining a new shop is one tap when logged in.
- If the visit happens within 48 hours of opening a notification from that shop, store notification_id.
- **[decided]** When the card is already full, a scan adds to total_visits and the visits table, but current_count stays at visits_required until redeemed.

## Flow 4: Redeem

- **[decided]** There is one way to redeem (user decision, 2026-12-17): the customer scans the counter QR with the phone's own camera, and the result page shows "🎁 Redeem" when current_count >= visits_required. The card on `/c` only says to do this.
- Tap Redeem -> the token of that same scan is sent (proves presence) -> in a transaction: create a ticket (redemption), reset current_count to 0, increment total_redeemed.
- **The ticket has no time limit** (user decision, 2026-12-17; it was 5 minutes before). It stays in My cards until the shop gives the item, so a tap by mistake does not cost the customer anything. A given ticket never works again.
- The shop chooses in Edit shop, with one tap, how it confirms the item. Both modes are kept until feedback from shops shows which one is better; then one becomes permanent. `redemptions.given_mode` records which mode was used.
  - `scan` (default): the ticket shows a QR with `/owner/free/{redemptionId}`. The owner scans it with the phone's own camera, sees the free item and the customer, and taps "Item given". Needs a phone with the owner's login; without it the login page comes first and then the ticket. Only the owner of that shop can open it.
  - `tap`: the ticket shows the round clock, and the shop taps "Item given" on the customer's phone. The server refuses this tap when the shop uses `scan`.
- Changing the mode also changes tickets that customers already have. An open ticket asks the server every 3 seconds, so it shows the new mode, or "Free item given", by itself.
- The page with a camera inside (`/c/redeem/[shopId]`) is switched off and goes to `/c`. Its code stays.
- **[decided]** While the customer has an unused ticket and the card is not full again, redeeming at that shop opens the same ticket.
- Full-screen ticket: shop name, "{reward_text} FREE", customer name, dark background with a soft brown glow (user decision), and the QR or the LIVE round clock with a second hand (no digits, user decision; it makes screenshots obvious).

## Customer card page (`/c`)

- All joined shops with stamps/progress, reward, last visit (date only, the time would let customers work out when the next visit counts); cards with a free item ready come first, then the last visited; with 3 or more shops each card is a short row that opens on tap, with 6 or more there is a search by shop name; buttons: Call, Google Maps, WhatsApp shop
- Notification on/off toggle
- The static poster QR (`/s/{shopId}`) opens this page or the join form and never adds a visit. Joining this way starts at count 0.

## Flow 5: Push notifications

- Owner "Send offer": title, message, optional image, audience:
  - All members
  - Not visited in X days (default 15)
  - One visit away from reward
- ~~Max 2 manual notifications per shop per 7 days~~ **[changed]** (user request, 2026-12-18: 2 a week blocked offers for special days like the shop's foundation day):
  - Limits per 30 days and per day (a day starts at midnight in India). The admin sets them for all shops (default 8 and 1) in Shops → Offer limits.
  - On one shop's page the admin can give the shop its own limits, extra offers for a special day (used after the limits, not counted), or stop its offers.
  - **[decided]** "No limit" (user request, 2026-12-18): one switch on the Offer limits page turns the limits off for all shops at once; a checkbox on a shop's page does it for one shop. A stopped shop still cannot send.
  - The owner's Send offer page shows how many are left in 30 days, how many were sent today, the extra offers, and when the next one is possible.
- **[decided]** A customer can mute one shop with the bell on its card (memberships.notifications_off). The switch at the top of My cards still turns off all shops on this phone. A muted shop sends neither offers nor free item alerts.
- **[decided]** A device keeps only its newest push subscription (security list).
- Automatic: at count = visits_required - 2 ("Only 2 visits to go!"), at count = visits_required - 1 ("Next visit FREE!") and at count = visits_required ("Your free item is ready!"), for every reward step. These do not use the manual limit.
- **[decided]** Owners control these reward alerts (user request) in "Automatic messages" on the Send offer page: they can turn "2 visits left" and "1 visit left" off, and change the title and message of all three. "Reward is ready" is always on. `{reward}` in a text becomes the reward name. Ready-made texts are used until the owner changes them (shops.reward_alerts, null = ready-made).
- **[decided]** "We miss you" message (user request): the owner turns it on once on the Send offer page, chooses 7, 14, 21 or 30 days, and can change the title and message (ready-made text given). Every customer who has not come for that many days gets it once, by itself. After a new visit and another long gap they get it again. It goes out between 10 am and 8 pm India time (checked every 10 minutes), only to customers with notifications on who did not mute the shop, not when the admin stopped the shop's offers or the plan has stopped. It does not use the offer limit. Its results are shown apart in the history ("We miss you").
- Title = shop name, icon = shop logo. The offer's own title goes in the first line of the body. Click opens that shop's card with the offer; opens are tracked via a URL param.
- Send only to members of that shop. Delete subscriptions that return 404/410.
- Send in background batches so the owner's request does not time out.
- **[decided]** An offer that nobody can receive (no one in the group has notifications on) is refused and does not use the weekly limit.
- **[decided]** "Sent" and "opened" count customers, not devices. Each customer's open counts once.
- **[decided]** Only addresses of known push services (Google, Mozilla, Microsoft, Apple) are accepted as subscriptions.

## Owner dashboard

- Today: visits, new customers, redemptions
- Customer list with search: name, phone, total visits, current count, last visit (paginated). Filter: free item ready, one visit left, not visited for 15 days. Sort: last visit, most visits, name (from the user's design, 2026-12-16)
- Per customer: "WhatsApp" button (wa.me/91{phone} with editable prefilled text), manual count adjust (+1/-1 with reason, saved in count_adjustments; never below 0)
- **[decided]** A manual change keeps the count between 0 and the visits required, and leaves total visits as they are. A +1 can send the automatic "one visit away" or "free item ready" alert, like a real visit.
- Notification history: sent, opened, visits from notification
- **[decided]** The history lists the latest 50 offers one by one. Automatic alerts are shown as one total.
- Export customers as CSV and vCard (.vcf). The vCard button is hidden for now (user decision, 2026-12-16); its code and backend route stay
- Settings: reward, visits required, visit gap, logo, regenerate QR secret, manage/revoke counter devices
- **[decided]** A new QR secret stops all old counter QRs at once. Counter screens get the new QR by themselves within 30 seconds; the wall poster keeps working.

## Smaller gifts on the way

User request, 2026-12-18. A shop can give several rewards on one card, for example 1 Plate Momo at visit 5, another 1 Plate Momo at visit 10, and a Momo Combo at visit 30. **[decided]** Up to 10 rewards (the free item and up to 9 before it) and up to 30 visits (user request, 2026-12-18: rewards at 5, 10, 15 … 30 visits, the same item allowed). Visits, not days in a row.

- Optional. Without them everything works as before. **[decided]** Edit shop has a switch (user request, 2026-12-18): "Single reward" shows only the free item and its visits; "Multiple rewards" shows 2 to 10 rewards in one list, each new one after the last with the same gap (5, 10, 15 …), each with a name and a visit. The last reward in the list is the free item (it empties the card), the others are the smaller gifts. Saving in "Single reward" removes the smaller gifts.
- Each gift has its own number of visits, below the visits of the free item, and two gifts cannot be at the same visit.
- **[decided]** Each gift is taken once per card. Taking a smaller gift does not change the count. Taking the free item at the end empties the card, and the gifts start again.
- **[decided]** A gift that was not taken is not lost: redeeming always gives the gift with the fewest visits first. An unused ticket is shown again before a new one is made, so a double tap gives one ticket.
- The ticket says which gift it is for (redemptions.reward_text). The card, the stamps (a gift icon at each gift), alerts ("one visit away", "ready"), the owner's filters "ready" and "one away", the poster and the admin panel know the gifts.
- Tables: shops.extra_rewards, memberships.last_reward_visits (the visits of the last smaller gift taken on this card), redemptions.reward_text.

## Log out on other phones

User request, 2026-12-18, from the security list.

- **[decided]** Only in the admin panel (user, 2026-12-18): owners have no such button. An owner who lost a phone asks the admin.
- Admin: Log out asks first, with "Also log out on my other devices" when there are any. On one shop, "Owner logged in on N phones" with Log out, for a lost phone: the owner is logged out everywhere and logs in again with OTP. This is noted in the activity.

## Admin panel (`/admin`)

Only for the user who runs AddaPass. It shows data, and manages prices and payments (see "Plans and payments"). It cannot change customers or visits. Must work well on phone, tablet and desktop (user request, 2026-12-18).

- Overview: shops, customers, visits and free items given (total and today), visits per day for 30 days, shops without a visit in 7 days, latest activity
- Shops: search, filter, sort; per shop the owner, members, visits, free items given, last visit, plan
- One shop: all numbers and settings, its members, its activity, call or WhatsApp the owner
- Customers: all customers of all shops; per customer the cards in each shop and the activity
- Who got a free item: the filter "Got a free item" in the member list of a shop and in the list of all customers. No separate list (user decision, 2026-12-18). When and how is in the activity of the customer.
- Activity: visits, new members, free items, offers, count changes, new shops, payments, changes by the admin
- Visits and free items are counted from the visits and tickets themselves. The totals stored on the cards are shown per customer, so a difference would be visible. `qr_secret` is never sent.

Access:

1. A long secret link, opened once on each device, saves a signed httpOnly cookie for 180 days. Without it every `/admin` page and every `/api/admin` address answers 404 (user request, 2026-12-17). Hiding the page is not the protection; steps 2 and 3 are.
2. Login with a password and a 6-digit code from an authenticator app, for 1 day. 5 wrong tries in 15 minutes block the login. A code works once.
3. The backend checks the cookie and the login on every request.

`npm run admin:setup` in `backend` makes the link and the password. Running it again replaces everything. Tables: **admins** (gate_key_hash, password_hash, totp_secret, totp_last_step), **admin_sessions** (admin_id, token_hash, expires_at).

## Plans and payments

User request, 2026-12-18. Shop owners pay for AddaPass, customers pay nothing. No payment gateway yet: online payment is a test window that takes no money.

State of a shop's plan:

| State | When | What works |
|---|---|---|
| Free trial | new shop, 30 days **[decided]** | everything |
| Paid | after a payment | everything |
| Payment due | the plan ended, 5 more days **[decided]** | everything, with a reminder for the owner |
| Stopped | after these days | see below |

- Stopped: counting visits, new members, sending offers, changing counts by hand.
- Still works: customers' cards, taking free items that are already earned (so the counter QR keeps running too), automatic alerts, owner login, customer list and download, editing the shop, paying.
- A member who scans at a stopped shop sees "Visits are paused" and the card. A stranger is told that the shop takes no new members. Neither is told that the shop has not paid.
- Paying early or in the extra days adds the months to the old end. After a stop the months start on the day of the payment.
- Shops that existed before this was built got 30 free days from that day.

Admin panel, page Payments:

- Plans (months, price, old price, note, on/off). First one: 1 month for ₹99.
- Offers: percent or rupees, for everyone or with a code, last day, most uses, only for the first payment, on/off. Only the offer that saves the most is used, offers are not added up. A shop can use each code once.
- Rules: free days for new shops, extra days to pay, phone number for help.
- On the page of a shop: add a payment that came by UPI, cash or bank, and change the last day with a reason. A payment can be undone; the old last day comes back unless the date was changed after it.
- Money received, number of shops in each state, all payments with search and filter. Every change by the admin is in Activity.

Owner: page `/owner/plan` (state, plans, discount code, payment, past payments), a reminder on the dashboard in the last 7 days. Website: the prices and free days, with links to start and to pay.

Rules for the code: the price is always worked out on the server. A payment is counted once, also when its end is reported many times. Tables: **billing_settings** (one row), **plans**, **discounts**, **payments** (keep their own copy of months and price), **admin_actions** (shop_id, text); **shops** has plan_ends_at and is_trial.

Not built: the real gateway, invoices/GST, automatic monthly payment, reminders by SMS or push.

## Security and abuse

- All counting and redeem logic is server-side in DB transactions. Never trust the client.
- Owners can only access their own shop's data (check owner_id on every query).
- Rate limit join/OTP/scan endpoints per IP and per phone (rate-limiter-flexible, Postgres store).
- Store only hashes of session tokens. Validate all input with zod.
- Never send qr_secret to the client, and never log it.
- CSV export escapes values starting with `=`, `+`, `-` or `@`, because customer names are typed by strangers and Excel would run them as formulas.

## Known platform limits

- iPhone push works only after "Add to Home Screen", on iOS 16.4 or later.
- On iPhone the home-screen app does not share cookies with Safari, and the camera opens scanned links in Safari. The customer therefore logs in once more inside the home-screen app; both are devices of the same customer.
- Camera, push and Wake Lock need HTTPS. `localhost` works on the PC; testing on a real phone needs an HTTPS tunnel.
- Railway/Render disks are wiped on redeploy, so uploaded logos and offer images need a persistent volume.

## Deliverables

1. Working app with all flows above
2. Sequelize models, associations and migrations; seed script with one demo shop and test customers
3. Service worker for push + PWA manifest
4. `.env.example` for backend and frontend (DATABASE_URL, STATIC_OTP, VAPID keys, app URL, etc.)
5. README: local setup with installed PostgreSQL, migrations/seeds, generating VAPID keys, switching to a real OTP provider, deploying to Railway/Render
