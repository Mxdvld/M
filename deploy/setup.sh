#!/usr/bin/env bash
# Puts the store online on a fresh Ubuntu 24.04 server. Run as root:
#   bash setup.sh example.mn
# Run it again at any time to update the store. Orders, products and photos are kept.
set -euo pipefail

DOMAIN="${1:-}"
REPO="${REPO:-https://github.com/Mxdvld/M.git}"
BRANCH="${BRANCH:-claude/wonderful-cray-r1mkbh}"
NODE=v22.24.0
APP=/opt/store DATA=/var/lib/store ENV_FILE=/etc/store.env

[[ $EUID -eq 0 ]] || { echo "Run this as root: sudo bash setup.sh $DOMAIN"; exit 1; }
[[ $DOMAIN =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,}$ ]] || { echo "Usage: bash setup.sh your-domain.mn (small letters, no https:// and no www)"; exit 1; }
. /etc/os-release
[[ $ID == ubuntu && ${VERSION_ID%%.*} -ge 24 ]] || { echo "This needs Ubuntu 24.04 or newer. This server has $PRETTY_NAME."; exit 1; }
if [[ -f /etc/caddy/Caddyfile ]] && ! grep -q 'store setup.sh' /etc/caddy/Caddyfile && ! grep -q '/usr/share/caddy' /etc/caddy/Caddyfile; then
  echo "Another website is already set up on this server. Stopping so it is not overwritten."; exit 1
fi

echo "1/5 Installing programs"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq git curl xz-utils ca-certificates iproute2 caddy >/dev/null
case "$(uname -m)" in x86_64) ARCH=x64 ;; aarch64) ARCH=arm64 ;; *) echo "Unsupported processor"; exit 1 ;; esac
if [[ "$(/opt/node/bin/node -v 2>/dev/null || true)" != "$NODE" ]]; then
  T=$(mktemp -d); F="node-$NODE-linux-$ARCH.tar.xz"
  curl -fsSL "https://nodejs.org/dist/$NODE/$F" -o "$T/$F"
  curl -fsSL "https://nodejs.org/dist/$NODE/SHASUMS256.txt" | grep " $F\$" | (cd "$T" && sha256sum -c --quiet)
  rm -rf /opt/node; mkdir -p /opt/node; tar -xJf "$T/$F" -C /opt/node --strip-components=1; rm -rf "$T"
fi

echo "2/5 Downloading the store"
if [[ -d $APP/.git ]]; then
  git -C $APP fetch -q --depth 1 origin "$BRANCH"; git -C $APP reset -q --hard FETCH_HEAD
else
  git clone -q --depth 1 -b "$BRANCH" "$REPO" $APP
fi
id store &>/dev/null || useradd --system --home-dir $DATA --shell /usr/sbin/nologin store
install -d -o store -g store -m 700 $DATA $DATA/backups

echo "3/5 Saving settings"
NEW_PASSWORD=""
if [[ ! -f $ENV_FILE ]]; then
  NEW_PASSWORD=$(head -c 300 /dev/urandom | tr -dc 'a-km-zA-HJ-NP-Z2-9' | head -c 18)
  (umask 077; echo "ADMIN_PASSWORD=$NEW_PASSWORD" > $ENV_FILE)
fi
cat > /etc/systemd/system/store.service <<UNIT
[Unit]
Description=Online store
After=network-online.target
Wants=network-online.target

[Service]
User=store
WorkingDirectory=$APP
# Listens on this server only; Caddy handles visitors and https
Environment=NODE_ENV=production HOST=127.0.0.1 PORT=3000 TRUST_PROXY=1 DATA_DIR=$DATA SITE_URL=https://$DOMAIN SAMPLE_DATA=hidden
EnvironmentFile=$ENV_FILE
ExecStart=/opt/node/bin/node --disable-warning=ExperimentalWarning server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$DATA

[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/systemd/system/store-backup.service <<UNIT
[Unit]
Description=Back up the online store

[Service]
Type=oneshot
User=store
Environment=DATA_DIR=$DATA
ExecStart=/opt/node/bin/node --disable-warning=ExperimentalWarning $APP/deploy/backup.js
UNIT
cat > /etc/systemd/system/store-backup.timer <<UNIT
[Unit]
Description=Back up the online store every night

[Timer]
OnCalendar=*-*-* 03:30
Persistent=true

[Install]
WantedBy=timers.target
UNIT
cat > /etc/caddy/Caddyfile <<CADDY
# Written by store setup.sh
$DOMAIN {
	encode zstd gzip
	reverse_proxy 127.0.0.1:3000
}
www.$DOMAIN {
	redir https://$DOMAIN{uri} permanent
}
CADDY

echo "4/5 Starting"
systemctl daemon-reload
systemctl enable -q store store-backup.timer caddy
systemctl restart store store-backup.timer
systemctl reload-or-restart caddy
if command -v ufw >/dev/null && ufw status | grep -q 'Status: active'; then ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; fi

echo "5/5 Checking"
for _ in $(seq 20); do curl -fs http://127.0.0.1:3000/healthz >/dev/null && break; sleep 1; done
curl -fs http://127.0.0.1:3000/healthz >/dev/null || { echo "The store did not start. Send this to Claude:"; journalctl -u store -n 30 --no-pager; exit 1; }

echo; echo "Done. The store is running."
MY_IP=$(ip -4 route get 1.1.1.1 2>/dev/null | grep -oP 'src \K\S+' || true)
DNS_IP=$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}' || true)
if [[ -z $DNS_IP || $MY_IP != "$DNS_IP" ]]; then
  echo "Next: in your domain settings, point $DOMAIN and www.$DOMAIN (A records) to this server's public IP address."
  echo "      Your hosting company shows it. This server reports: ${MY_IP:-unknown}"
fi
echo "Store: https://$DOMAIN"
echo "Admin: https://$DOMAIN/admin"
[[ -z $NEW_PASSWORD ]] || echo "Admin password (write it down, keep it private): $NEW_PASSWORD"
