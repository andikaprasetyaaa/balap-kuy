#!/bin/bash
# ASPAL LIAR: klik dua kali untuk menyalakan game / double-click to start the game (macOS, Linux)
cd "$(dirname "$0")" || exit 1

# Terminal kadang belum tahu letak Node; cari di tempat pemasangan yang lazim.
if ! command -v node >/dev/null 2>&1; then
  for d in /opt/homebrew/bin /usr/local/bin "$HOME/.volta/bin" "$HOME"/.nvm/versions/node/*/bin; do
    [ -x "$d/node" ] && PATH="$d:$PATH"
  done
fi

ok=1
if ! command -v node >/dev/null 2>&1; then
  printf '\n  Node.js belum terpasang di komputer ini.\n  Unduh versi LTS dari https://nodejs.org, pasang, lalu klik MULAI lagi.\n'
  printf '\n  Node.js is not installed on this computer.\n  Get the LTS version from https://nodejs.org, install it, then open MULAI again.\n\n'
  ok=0
elif ! node -e 'process.exit(parseInt(process.versions.node) < 18 ? 1 : 0)'; then
  printf '\n  Node.js di komputer ini terlalu lama (%s). Perlu versi 18 atau lebih baru: https://nodejs.org\n' "$(node -v)"
  printf '  Node.js on this computer is too old (%s). Version 18 or newer is needed: https://nodejs.org\n\n' "$(node -v)"
  ok=0
fi

if [ "$ok" = 1 ]; then node server.js --buka; else read -r -p "  Enter..." _; fi
