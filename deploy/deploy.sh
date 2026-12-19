#!/usr/bin/env bash
# Puts the newest code from GitHub (main) on this server and restarts the app.
#
# GitHub Actions runs this after every push to main (see .github/workflows/ci.yml).
# By hand, on the server as the ubuntu user:  bash ~/addapass/app/deploy/deploy.sh
#
# How it works, so the live site keeps running while a new version is built:
#   ~/addapass/app               git copy of the code (only used to get the code)
#   ~/addapass/releases/<commit> one folder per version, built there
#   ~/addapass/current           points to the live version; pm2 runs from here
# After a build passes, "current" is switched to the new folder and the app restarts.
# If the new version does not answer, "current" goes back to the old folder.
# Database changes are NOT undone on a rollback, so keep migrations backward compatible.
set -euo pipefail

REPO=https://github.com/Developer-Bandhan/addaPass.git
ROOT=/home/ubuntu/addapass
APP=$ROOT/app
RELEASES=$ROOT/releases
CURRENT=$ROOT/current
ENV_FILE=$ROOT/backend.env       # kept outside the code, so a deploy never touches it
SITE=https://addapass.renolds.in
KEEP=3                           # versions kept on disk, the live one included

step() { echo; echo "==> $*"; }
fail() { echo; echo "DEPLOY FAILED: $*" >&2; exit 1; }

# Everything is inside main(): bash reads the whole function before running it,
# so the git update below can safely change this file while it runs.
main() {
  exec 9>"$ROOT/.deploy.lock"
  flock -n 9 || fail "another deploy is running"

  if [[ ${1:-} != --fetched ]]; then
    step "Code"
    [[ -d $APP/.git ]] || git clone --quiet "$REPO" "$APP"
    git -C "$APP" fetch --quiet origin main
    git -C "$APP" reset --quiet --hard origin/main
    # Run the script again, now the newest copy of it.
    exec 9>&-
    exec bash "$APP/deploy/deploy.sh" --fetched
  fi

  local sha rel prev
  sha=$(git -C "$APP" rev-parse --short=12 HEAD)
  rel=$RELEASES/$sha
  prev=$(readlink -e "$CURRENT" 2>/dev/null || true)
  echo "Now at $(git -C "$APP" log -1 --format='%h %s')"

  if [[ $prev == "$rel" ]]; then
    echo "This version is already live. Nothing to do."
    exit 0
  fi

  step "New folder: $rel"
  rm -rf "$rel"
  mkdir -p "$rel"
  git -C "$APP" archive HEAD | tar -x -C "$rel"

  step "Backend packages"
  cd "$rel/backend"
  npm ci --no-audit --no-fund --loglevel=error
  write_env_once
  ln -sfn "$ENV_FILE" "$rel/backend/.env"

  step "Backend build"
  npm run build --silent

  step "Frontend packages and build (a few minutes on this small server)"
  cd "$rel/frontend"
  npm ci --no-audit --no-fund --loglevel=error
  # Reuse the last build's cache: faster.
  if [[ -d $prev/frontend/.next/cache ]]; then
    mkdir -p .next
    cp -r "$prev/frontend/.next/cache" .next/
  fi
  NEXT_TELEMETRY_DISABLED=1 BACKEND_URL=http://127.0.0.1:4000 npm run build

  step "Database changes"
  cd "$rel/backend"
  npx --no-install sequelize-cli db:migrate

  step "Switch to the new version"
  switch_to "$rel"
  start_app

  step "Health check"
  if ! healthy "$rel"; then
    if [[ -n $prev && -d $prev && $prev == "$RELEASES"/* ]]; then
      echo "New version does not answer. Going back to $(basename "$prev")."
      switch_to "$prev"
      start_app
      healthy "$prev" || echo "The old version does not answer either. Check: pm2 logs" >&2
    fi
    pm2 logs --nostream --lines 30 || true
    fail "new version $sha did not start"
  fi
  pm2 save

  update_caddy "$rel"
  clean_up

  echo
  echo "Done: $SITE is now at $sha"
  pm2 status
}

# The backend settings file, written once on a new server.
write_env_once() {
  [[ -f $ENV_FILE ]] && return
  step "Backend settings (first time only): $ENV_FILE"
  source "$HOME/.addapass-db"   # DATABASE_URL, made by server-setup.sh
  local vapid vapid_public vapid_private otp
  vapid=$(npx --no-install web-push generate-vapid-keys --json)
  vapid_public=$(node -e "console.log(JSON.parse(process.argv[1]).publicKey)" "$vapid")
  vapid_private=$(node -e "console.log(JSON.parse(process.argv[1]).privateKey)" "$vapid")
  otp=$(shuf -i 1000-9999 -n 1)
  (
    umask 077
    cat > "$ENV_FILE" <<SETTINGS
NODE_ENV=production
PORT=4000
DATABASE_URL=$DATABASE_URL
DATABASE_SSL=false
DATABASE_POOL_MAX=10

# Testing only: one code for every number until SMS OTP is added. Never market with this.
OTP_PROVIDER=static
STATIC_OTP=$otp
ALLOW_STATIC_OTP=true

AUTH_SECRET=$(openssl rand -hex 32)
UPLOAD_DIR=$ROOT/uploads
# Caddy sets X-Forwarded-For; Next.js passes it on without adding to it.
TRUST_PROXY_HOPS=1

# Changing these later turns notifications off for every customer. Back this file up.
VAPID_PUBLIC_KEY=$vapid_public
VAPID_PRIVATE_KEY=$vapid_private
VAPID_SUBJECT=$SITE

# No online payment yet: the admin enters payments in the admin panel.
PAYMENT_PROVIDER=none
ALLOW_TEST_PAYMENT=false
SETTINGS
  )
  echo "Written. Login code for testing: $otp"
}

# Points "current" at a version folder in one step (no moment without it).
switch_to() {
  ln -sfn "$1" "$CURRENT.new"
  mv -T "$CURRENT.new" "$CURRENT"
}

# Starts both apps from "current". Apps from the old layout (~/addapass/app) are
# removed first, once, because pm2 cannot move an app to a new folder in place.
start_app() {
  local config=$CURRENT/deploy/ecosystem.config.cjs
  local where
  where=$(pm2 jlist | node -e '
    const apps = JSON.parse(require("fs").readFileSync(0, "utf8"));
    const a = apps.find((p) => p.name === "addapass-backend");
    console.log(a ? `${a.pm2_env.pm_cwd} ${a.pm2_env.exec_mode}` : "");
  ')
  if [[ -n $where && $where != "$CURRENT/backend fork_mode" ]]; then
    echo "Moving the apps to $CURRENT"
    pm2 delete addapass-backend addapass-frontend >/dev/null || true
  fi
  pm2 startOrRestart "$config" --update-env
}

# True when both apps answer and the backend runs from the given folder.
healthy() {
  local want=$1/backend pid cwd
  for _ in $(seq 1 30); do
    sleep 2
    curl -fsS -o /dev/null --max-time 5 http://127.0.0.1:4000/api/health || continue
    curl -fsS -o /dev/null --max-time 10 http://127.0.0.1:3001/ || continue
    pid=$(pm2 pid addapass-backend)
    cwd=$(readlink -f "/proc/$pid/cwd" 2>/dev/null || true)
    if [[ $cwd != "$want" ]]; then
      echo "Backend runs from $cwd, expected $want" >&2
      return 1
    fi
    echo "Backend and frontend answer."
    return 0
  done
  return 1
}

update_caddy() {
  if ! cmp -s "$1/deploy/Caddyfile" /etc/caddy/Caddyfile; then
    step "Caddy settings"
    sudo cp "$1/deploy/Caddyfile" /etc/caddy/Caddyfile
    sudo systemctl reload caddy
  fi
}

# Keeps the newest $KEEP versions. Also removes the old build from ~/addapass/app,
# which ran the site before versions had their own folders.
clean_up() {
  local live old
  live=$(readlink -f "$CURRENT")
  # shellcheck disable=SC2012
  ls -1dt "$RELEASES"/*/ | sed 's:/$::' | tail -n +$((KEEP + 1)) | while read -r old; do
    [[ $old == "$live" ]] && continue
    echo "Removing old version $(basename "$old")"
    rm -rf "$old"
  done
  rm -rf "$APP/backend/node_modules" "$APP/backend/dist" "$APP/backend/.env" \
    "$APP/frontend/node_modules" "$APP/frontend/.next"
}

main "$@"
