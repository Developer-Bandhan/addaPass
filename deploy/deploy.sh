#!/usr/bin/env bash
# Puts the newest code from GitHub (main) on this server and restarts the app.
# Run on the server as the ubuntu user:  bash ~/addapass/app/deploy/deploy.sh
# The first run also clones the code, writes the backend settings and sets up Caddy.
set -euo pipefail

REPO=https://github.com/Developer-Bandhan/addaPass.git
ROOT=/home/ubuntu/addapass
APP=$ROOT/app
ENV_FILE=$ROOT/backend.env       # kept outside the code folder, so a deploy never touches it
SITE=https://addapass.renolds.in

step() { echo; echo "==> $*"; }

step "Code"
if [[ ! -d $APP/.git ]]; then
  git clone --quiet "$REPO" "$APP"
fi
cd "$APP"
git fetch --quiet origin main
git reset --quiet --hard origin/main
echo "Now at $(git log -1 --format='%h %s')"

step "Backend packages"
cd "$APP/backend"
npm ci --no-audit --no-fund --loglevel=error

if [[ ! -f $ENV_FILE ]]; then
  step "Backend settings (first time only): $ENV_FILE"
  source "$HOME/.addapass-db"   # DATABASE_URL, made by server-setup.sh
  VAPID=$(npx --no-install web-push generate-vapid-keys --json)
  VAPID_PUBLIC=$(node -e "console.log(JSON.parse(process.argv[1]).publicKey)" "$VAPID")
  VAPID_PRIVATE=$(node -e "console.log(JSON.parse(process.argv[1]).privateKey)" "$VAPID")
  OTP=$(shuf -i 1000-9999 -n 1)
  umask 077
  cat > "$ENV_FILE" <<SETTINGS
NODE_ENV=production
PORT=4000
DATABASE_URL=$DATABASE_URL
DATABASE_SSL=false
DATABASE_POOL_MAX=10

# Testing only: one code for every number until SMS OTP is added. Never market with this.
OTP_PROVIDER=static
STATIC_OTP=$OTP
ALLOW_STATIC_OTP=true

AUTH_SECRET=$(openssl rand -hex 32)
UPLOAD_DIR=$ROOT/uploads
# Caddy sets X-Forwarded-For; Next.js passes it on without adding to it.
TRUST_PROXY_HOPS=1

# Changing these later turns notifications off for every customer. Back this file up.
VAPID_PUBLIC_KEY=$VAPID_PUBLIC
VAPID_PRIVATE_KEY=$VAPID_PRIVATE
VAPID_SUBJECT=$SITE

# No online payment yet: the admin enters payments in the admin panel.
PAYMENT_PROVIDER=none
ALLOW_TEST_PAYMENT=false
SETTINGS
  echo "Written. Login code for testing: $OTP"
fi
ln -sfn "$ENV_FILE" "$APP/backend/.env"

step "Backend build and database changes"
npm run build --silent
npx --no-install sequelize-cli db:migrate

step "Frontend packages and build (a few minutes on this small server)"
cd "$APP/frontend"
npm ci --no-audit --no-fund --loglevel=error
NEXT_TELEMETRY_DISABLED=1 BACKEND_URL=http://127.0.0.1:4000 npm run build

step "Start or restart the app"
pm2 startOrReload "$APP/deploy/ecosystem.config.cjs" --update-env
pm2 save

if ! cmp -s "$APP/deploy/Caddyfile" /etc/caddy/Caddyfile; then
  step "Caddy settings"
  sudo cp "$APP/deploy/Caddyfile" /etc/caddy/Caddyfile
  sudo systemctl reload caddy
fi

echo
echo "Done: $SITE"
pm2 status
