#!/bin/bash
# Double-click to build Heer from this folder and put her in Home > Applications.
DIR="$(cd "$(dirname "$0")" && pwd)"; cd "$DIR"; export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH
exec > >(tee "$DIR/setup.log") 2>&1
fail() { echo; echo "FAILED: $1"; echo "Send a screenshot of this window for help."; exit 1; }
command -v node >/dev/null || fail "Please install Node.js first: https://nodejs.org"
osascript -e 'tell application id "com.amir.heer" to quit' >/dev/null 2>&1; sleep 1
echo "== 1/3 Parts"; npm install --no-fund --no-audit || fail "npm install"
echo "== 2/3 Building Heer"; OUT="$(mktemp -d /tmp/heer-build.XXXXXX)"; CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac dir --publish never -c.directories.output="$OUT" || fail "build"
A="$(ls -d "$OUT"/mac*/Heer.app | head -1)"; [ -d "$A" ] || fail "no app was built"
echo "== 3/3 Installing"; mkdir -p "$HOME/Applications"; rm -rf "$HOME/Applications/Heer.app"; ditto "$A" "$HOME/Applications/Heer.app" || fail "copy"; rm -rf "$OUT"
# Keep using the chats, settings and downloads in this folder.
mkdir -p "$HOME/Library/Application Support/Heer"; printf '%s' "$DIR" > "$HOME/Library/Application Support/Heer/location.txt"
[ -d "$HOME/Applications/LIFEOS.app" ] && rm -rf "$HOME/Applications/LIFEOS.app"  # the old name of this app
open "$HOME/Applications/Heer.app"; echo "HEER IS INSTALLED"
