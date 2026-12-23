#!/usr/bin/env bash
# O'yinni Ubuntu yoki Debian serverga o'rnatadi yoki yangilaydi. Qayta ishga tushirsa bo'ladi.
# Odatda qo'lda chaqirilmaydi: npm run deploy o'zi yuboradi va ishga tushiradi.
#   bash setup.sh domen.uz    HTTPS bilan (domen shu serverga qaratilgan bo'lishi kerak)
#   bash setup.sh             domensiz, faqat sinash uchun: http://<server manzili>/
set -Eeuo pipefail
umask 022

DOMAIN=${1:-}
# Sinov uchun: hamma yo'l shu papkaning ichida bo'ladi.
ROOT=${ROOT_DIR:-}
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
APP=$ROOT/opt/poyga
PORT=4321

# Shu versiyada sinalgan. Yig'indilar https://nodejs.org/dist/v26.15.1/SHASUMS256.txt dan.
NODE=v26.15.1
SHA_x64=382e7f8a496c242fcfa2063d23d7904cb5b0629a6cb059e26548f047511e41ae
SHA_arm64=47740c479c839dec174bfffccda8207540211c4d33031759fa168472f2fa6420

say() { printf '\n== %s\n' "$*"; }
fail() { trap - ERR; printf '\nXATO: %s\n' "$*" >&2; exit 1; }
trap 'fail "oʻrnatish $LINENO-qatorda toʻxtadi. Yuqoridagi xabarni oʻqing."' ERR

[ -n "$ROOT" ] || [ "$EUID" -eq 0 ] || fail "root huquqi kerak"
command -v apt-get > /dev/null && command -v systemctl > /dev/null || fail "Ubuntu yoki Debian kerak"
[ -z "$DOMAIN" ] || [[ $DOMAIN =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || fail "domen notoʻgʻri yozilgan: $DOMAIN"
[ -f "$HERE/server/main.js" ] && [ -f "$HERE/site/index.html" ] || fail "toʻplam butun emas: server/ yoki site/ yoʻq"
case $(uname -m) in
  x86_64) ARCH=x64 SHA=$SHA_x64 ;;
  aarch64) ARCH=arm64 SHA=$SHA_arm64 ;;
  *) fail "bunday protsessorga moslanmagan: $(uname -m)" ;;
esac
# 80-portda boshqa sayt tursa, unga tegilmaydi.
if ss -ltnpH 'sport = :80' | grep -v '"caddy"' | grep -q .; then
  fail "80-port band: serverda boshqa sayt dasturi bor (nginx yoki apache). Toza Ubuntu bilan qayta oʻrnating yoki uni oʻzingiz oʻchiring."
fi

say "Kerakli dasturlar"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q curl ca-certificates xz-utils gnupg debian-keyring debian-archive-keyring apt-transport-https

if [ ! -x "$APP/node-$NODE/bin/node" ]; then
  say "Node $NODE"
  TMP=$(mktemp -d)
  curl -fsSL -o "$TMP/node.tar.xz" "https://nodejs.org/dist/$NODE/node-$NODE-linux-$ARCH.tar.xz"
  echo "$SHA  $TMP/node.tar.xz" | sha256sum -c --quiet - || fail "Node fayli buzilgan yoki almashtirilgan, oʻrnatilmadi"
  mkdir -p "$TMP/node" "$APP"
  tar -xJf "$TMP/node.tar.xz" -C "$TMP/node" --strip-components=1
  mv "$TMP/node" "$APP/node-$NODE"
  rm -rf "$TMP"
fi

say "Oʻyin fayllari"
id poyga > /dev/null 2>&1 || useradd --system --home-dir /var/lib/poyga --shell /usr/sbin/nologin poyga
OLD=$(readlink "$APP/current" 2> /dev/null || true)
OLD_NODE=$(readlink "$APP/node" 2> /dev/null || true)
NEW=releases/$(date +%Y%m%d-%H%M%S)
mkdir -p "$APP/$NEW"
cp -r "$HERE/server" "$HERE/site" "$APP/$NEW/"
chmod -R a+rX "$APP/$NEW"
ln -sfn "$NEW" "$APP/current"
ln -sfn "node-$NODE" "$APP/node"

mkdir -p "$ROOT/etc/systemd/system"
if [ ! -f "$ROOT/etc/poyga.env" ]; then
  cat > "$ROOT/etc/poyga.env" << ENV
# Oʻyin serveri sozlamalari. Oʻzgartirgach: systemctl restart poyga
PORT=$PORT
HOST=127.0.0.1
TRUST_PROXY=1
SITE_DIR=/opt/poyga/current/site
DATA_DIR=/var/lib/poyga
MAX_BOTS=12
# Oʻyindagi "Server: …" yozuvi. Server boshqa shaharda boʻlsa, toʻgʻrilang.
PLACE="Toshkent, Oʻzbekiston"
ENV
fi
cp "$HERE/poyga.service" "$ROOT/etc/systemd/system/poyga.service"
systemctl daemon-reload
systemctl enable -q poyga
systemctl restart poyga

healthy() {
  for _ in $(seq 1 "$2"); do
    if curl -fsS -m 5 "$1/health" > /dev/null 2>&1; then return 0; fi
    sleep "${WAIT:-1}"
  done
  return 1
}
if ! healthy "http://127.0.0.1:$PORT" 20; then
  journalctl -u poyga -n 30 --no-pager || true
  if [ -n "$OLD" ]; then
    ln -sfn "$OLD" "$APP/current"
    [ -z "$OLD_NODE" ] || ln -sfn "$OLD_NODE" "$APP/node"
    systemctl restart poyga
    fail "yangi nusxa ishga tushmadi, oldingisi qaytarildi"
  fi
  fail "server ishga tushmadi, sababi yuqorida"
fi

if ! command -v caddy > /dev/null; then
  say "Caddy (HTTPS sertifikatini oʻzi oladi va yangilaydi)"
  KEY=$ROOT/usr/share/keyrings/caddy-stable-archive-keyring.gpg
  LIST=$ROOT/etc/apt/sources.list.d/caddy-stable.list
  mkdir -p "$(dirname "$KEY")" "$(dirname "$LIST")"
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o "$KEY"
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > "$LIST"
  chmod o+r "$KEY" "$LIST"
  apt-get update -q
  apt-get install -y -q caddy
fi

say "Manzil"
CADDY=$ROOT/etc/caddy/Caddyfile
MARK="# npm run deploy yozgan, qoʻlda oʻzgartirmang"
mkdir -p "$(dirname "$CADDY")"
# Boshqa birov yozgan sozlama yo'qolmaydi, yoniga ko'chiriladi.
if [ -f "$CADDY" ] && ! grep -qF "$MARK" "$CADDY"; then cp "$CADDY" "$CADDY.oldingi-$(date +%s)"; fi
{
  echo "$MARK"
  echo "${DOMAIN:-:80} {"
  printf '\treverse_proxy 127.0.0.1:%s {\n\t\tstream_close_delay 5m\n\t}\n}\n' "$PORT"
  if [ -n "$DOMAIN" ] && getent ahostsv4 "www.$DOMAIN" > /dev/null; then
    printf 'www.%s {\n\tredir https://%s{uri} permanent\n}\n' "$DOMAIN" "$DOMAIN"
  fi
} > "$CADDY"
caddy validate --config "$CADDY" --adapter caddyfile > /dev/null 2>&1 || fail "Caddy sozlamasi yaroqsiz: $CADDY"
if command -v ufw > /dev/null && ufw status | grep -q 'Status: active'; then ufw allow 80/tcp > /dev/null; ufw allow 443/tcp > /dev/null; fi
systemctl enable -q caddy
systemctl reload-or-restart caddy

# Oxirgi uchta nusxa qoladi.
find "$APP/releases" -mindepth 1 -maxdepth 1 -type d | sort | head -n -3 | while read -r old; do rm -rf -- "$old"; done

if [ -z "$DOMAIN" ]; then
  say "Tayyor. Domensiz manzil: http://$(hostname -I | cut -d' ' -f1)/game/"
elif healthy "https://$DOMAIN" 30; then
  say "Tayyor: https://$DOMAIN/game/"
else
  say "Server ishlayapti, lekin https://$DOMAIN hali ochilmadi"
  echo "Domen koʻrsatayotgan manzil: $({ getent ahostsv4 "$DOMAIN" || echo topilmadi; } | cut -d' ' -f1 | sort -u | tr '\n' ' ')"
  echo "Shu serverning manzili: $(hostname -I)"
  echo "Ikkalasi bir xil boʻlmasa, domen sozlamasida A yozuvini toʻgʻrilang. Yangi yozuv tarqalishi bir necha soat oladi, sertifikat keyin oʻzi olinadi."
fi
