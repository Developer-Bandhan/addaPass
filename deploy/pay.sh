#!/usr/bin/env bash
# Puts the Razorpay live keys on the server. Secrets are typed in hidden and never printed.
# From the PC (PowerShell):
#   ssh -t addapass "bash ~/addapass/app/deploy/pay.sh setup"    live keys (rzp_live_, real money)
#   ssh addapass "bash ~/addapass/app/deploy/pay.sh status"      which keys are set (never the values)
set -euo pipefail

ENV_FILE=/home/ubuntu/addapass/backend.env

value() { grep -m1 "^$1=" "$ENV_FILE" | cut -d= -f2- || true; }

# Sets NAME=VALUE without sed, so any character in a secret is safe. Keeps the file's permissions.
set_value() {
  local tmp
  tmp=$(mktemp)
  NAME=$1 VALUE=$2 awk '
    BEGIN { name = ENVIRON["NAME"]; line = name "=" ENVIRON["VALUE"] }
    index($0, name "=") == 1 { if (!done) print line; done = 1; next }
    { print }
    END { if (!done) print line }
  ' "$ENV_FILE" > "$tmp"
  cat "$tmp" > "$ENV_FILE"
  rm -f "$tmp"
}

is_set() { [[ -n $(value "$1") ]] && echo yes || echo no; }

setup() {
  local id secret webhook
  read -rp "Key Id (starts with rzp_live_): " id
  if [[ ! $id =~ ^rzp_live_[A-Za-z0-9]+$ ]]; then
    echo "That is not a live Key Id (rzp_live_...). Nothing changed." >&2
    exit 1
  fi
  read -rsp "Key Secret (hidden while you paste), then Enter: " secret
  echo
  if [[ -z $secret || $secret =~ [[:space:]] ]]; then
    echo "The Key Secret is empty or has spaces. Nothing changed." >&2
    exit 1
  fi
  read -rsp "Webhook Secret (hidden; just Enter to skip for now): " webhook
  echo
  if [[ $webhook =~ [[:space:]] ]]; then
    echo "The Webhook Secret has spaces. Nothing changed." >&2
    exit 1
  fi

  cp -p "$ENV_FILE" "$ENV_FILE.bak"
  set_value RAZORPAY_KEY_ID "$id"
  set_value RAZORPAY_KEY_SECRET "$secret"
  [[ -n $webhook ]] && set_value RAZORPAY_WEBHOOK_SECRET "$webhook"
  set_value PAYMENT_PROVIDER razorpay

  pm2 restart addapass-backend --update-env > /dev/null
  sleep 3
  if ! curl -fsS -o /dev/null --max-time 5 http://127.0.0.1:4000/api/health; then
    echo "Backend does not start with these values, so the old ones are back." >&2
    mv "$ENV_FILE.bak" "$ENV_FILE"
    pm2 restart addapass-backend --update-env > /dev/null
    echo "See why: pm2 logs addapass-backend --lines 30 --nostream" >&2
    exit 1
  fi
  rm -f "$ENV_FILE.bak"
  echo "Razorpay live keys are set. Owners can now pay online with real money."
  [[ -z $webhook ]] && echo "No webhook secret yet: run this again with it after you make the webhook."
  return 0
}

case ${1:-} in
  setup) setup ;;
  status)
    echo "PAYMENT_PROVIDER=$(value PAYMENT_PROVIDER)"
    echo "key $(is_set RAZORPAY_KEY_ID), secret $(is_set RAZORPAY_KEY_SECRET), webhook $(is_set RAZORPAY_WEBHOOK_SECRET)"
    ;;
  *)
    echo "Use: setup | status" >&2
    exit 1
    ;;
esac
