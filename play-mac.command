#!/bin/bash
# Double-click to play. What it does is in tools/play.mjs.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null; then
  # a double-click may not know where Homebrew or the installer put it
  export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
fi
if ! command -v node >/dev/null; then
  echo "The game needs Node, which isn't on this computer. Get it from https://nodejs.org, then open this again."
  exit 1
fi
node tools/play.mjs "$@"
