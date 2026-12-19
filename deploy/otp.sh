#!/usr/bin/env bash
# Sets up SMS login codes (otpflow.in) on the live server. Once is enough.
# Switching between the test code and real SMS is in the admin panel (Overview > Login code).
# From the PC (PowerShell):
#   ssh -t addapass "bash ~/addapass/app/deploy/otp.sh setup"    asks for the key, without showing it
#   ssh addapass "bash ~/addapass/app/deploy/otp.sh status"      is SMS set up, and the wallet
set -euo pipefail

ENV_FILE=/home/ubuntu/addapass/backend.env

value() { grep -m1 "^$1=" "$ENV_FILE" | cut -d= -f2- || true; }

set_value() {
  if grep -q "^$1=" "$ENV_FILE"; then
    sed -i "s|^$1=.*|$1=$2|" "$ENV_FILE"
  else
    echo "$1=$2" >> "$ENV_FILE"
  fi
}

case ${1:-} in
  setup)
    read -rsp "Paste the OTP Flow API key (starts with otpf_), then press Enter: " key
    echo
    if [[ ! $key =~ ^otpf_[A-Za-z0-9_-]+$ ]]; then
      echo "That does not look like an OTP Flow key. Nothing changed." >&2
      exit 1
    fi
    set_value OTPFLOW_API_KEY "$key"
    set_value OTP_PROVIDER otpflow
    pm2 restart addapass-backend --update-env > /dev/null
    sleep 3
    if ! curl -fsS -o /dev/null --max-time 5 http://127.0.0.1:4000/api/health; then
      echo "Backend does not answer. Check: pm2 logs addapass-backend --lines 30 --nostream" >&2
      exit 1
    fi
    echo "SMS is set up. Login still uses the test code until you switch it in the admin panel."
    ;;
  status)
    echo "OTP_PROVIDER=$(value OTP_PROVIDER)"
    key=$(value OTPFLOW_API_KEY)
    if [[ $key == otpf_* ]]; then
      echo -n "OTP Flow wallet: "
      curl -fsS --max-time 10 -H "Authorization: Bearer $key" https://otpflow.in/balance || echo "could not ask"
      echo
    else
      echo "No OTP Flow key on this server yet."
    fi
    ;;
  *)
    echo "Use: setup | status" >&2
    exit 1
    ;;
esac
