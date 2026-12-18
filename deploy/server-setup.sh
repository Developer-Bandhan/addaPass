#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu server (24.04 or 26.04) for AddaPass.
# Run as: sudo bash server-setup.sh
# Safe to run again: every step checks what is already there.
#
# Installs: Node.js 22, PostgreSQL, Caddy (HTTPS), pm2, a 2 GB swap file, a firewall (ufw),
# fail2ban and automatic security updates. Creates the database and its user.
# The app itself is put on the server later, by the deploy step.
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Please run with sudo: sudo bash $0" >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
export NEEDRESTART_MODE=a
APP_USER=ubuntu
APP_DIR=/home/$APP_USER/addapass
DB_NAME=addapass
DB_USER=addapass

step() { echo; echo "==> $*"; }

step "Updating the system"
apt-get update -q
apt-get upgrade -y -q
apt-get install -y -q ca-certificates curl gnupg git ufw fail2ban unattended-upgrades

step "Automatic security updates"
dpkg-reconfigure -f noninteractive unattended-upgrades

step "Swap file (2 GB): the server has only 1 GB of memory"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf
  sysctl -p /etc/sysctl.d/99-swap.conf
fi

step "Node.js 22"
if ! command -v node >/dev/null || [[ "$(node -v)" != v22.* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -q nodejs
fi
node -v

step "pm2 (keeps the app running and starts it after a reboot)"
command -v pm2 >/dev/null || npm install -g pm2
env PATH="$PATH:/usr/bin" pm2 startup systemd -u "$APP_USER" --hp "/home/$APP_USER" >/dev/null

step "PostgreSQL"
apt-get install -y -q postgresql
systemctl enable --now postgresql
# Only this server may connect: PostgreSQL listens on localhost by default. Keep it that way.

step "Database and its user"
DB_ENV_FILE=/home/$APP_USER/.addapass-db
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$DB_USER'" | grep -q 1; then
  DB_PASSWORD="$(openssl rand -hex 24)"
  sudo -u postgres psql -q -c "CREATE ROLE $DB_USER LOGIN PASSWORD '$DB_PASSWORD'"
  echo "DATABASE_URL=postgres://$DB_USER:$DB_PASSWORD@127.0.0.1:5432/$DB_NAME" > "$DB_ENV_FILE"
  chown "$APP_USER:$APP_USER" "$DB_ENV_FILE"
  chmod 600 "$DB_ENV_FILE"
fi
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1; then
  sudo -u postgres createdb -O "$DB_USER" "$DB_NAME"
fi

step "Caddy (web server with free HTTPS)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q
  apt-get install -y -q caddy
fi
systemctl enable caddy

step "Firewall: only SSH, HTTP and HTTPS from outside"
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable

step "fail2ban: blocks addresses that keep failing to log in by SSH"
cat > /etc/fail2ban/jail.d/sshd.local <<'EOF'
[sshd]
enabled = true
maxretry = 5
bantime = 1h
EOF
systemctl enable --now fail2ban
systemctl restart fail2ban

step "Folders for the app"
mkdir -p "$APP_DIR" "$APP_DIR/uploads" "$APP_DIR/backups"
chown -R "$APP_USER:$APP_USER" "$APP_DIR"

echo
echo "Done."
echo "  Node:       $(node -v)"
echo "  PostgreSQL: $(sudo -u postgres psql -tAc 'SHOW server_version' | xargs)"
echo "  Caddy:      $(caddy version | cut -d' ' -f1)"
echo "  Swap:       $(swapon --show=SIZE --noheadings | xargs)"
echo "  Database:   $DB_NAME (connection in $DB_ENV_FILE, readable only by $APP_USER)"
