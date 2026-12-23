#!/bin/sh
# Opens pages of the lab in Safari on a simulated iPhone and takes a picture of each, to check them in WebKit.
# usage: [FINGER=1] lab/tools/iphone.sh <out folder> <seconds to wait> <page> [<page>:<seconds> ...]      a page is a slug, or / for the index
# With FINGER=1 each page also makes its own main gesture and reports errors and the frame rate (see finger.js).
# Needs Xcode. Nothing plays sound, because sound in the lab always waits for a tap.
cd "$(dirname "$0")/../.."
OUT=$1; WAIT=$2; shift 2
DEVICE=${DEVICE:-iPhone 18 Pro}
PORT=8793
mkdir -p "$OUT"
if [ -n "$FINGER" ]; then python3 lab/tools/finger.py $PORT > "$OUT/finger.log" 2>&1 &
else python3 -m http.server $PORT --directory lab/public --bind 127.0.0.1 >/dev/null 2>&1 & fi
SERVER=$!
WAS=$(xcrun simctl list devices booted | grep -c "$DEVICE (")
finish() { kill $SERVER 2>/dev/null; [ "$WAS" = 0 ] && xcrun simctl shutdown "$DEVICE" 2>/dev/null; [ -n "$FINGER" ] && cat "$OUT/finger.log"; }
trap finish EXIT
until curl -s -o /dev/null "http://localhost:$PORT/"; do sleep .2; done
xcrun simctl boot "$DEVICE" 2>/dev/null
xcrun simctl bootstatus "$DEVICE" >/dev/null 2>&1
[ "$WAS" = 0 ] && { xcrun simctl openurl "$DEVICE" "http://localhost:$PORT/404.html"; sleep 10; }      # Safari needs a moment after a cold start, or the first page fails to load
for item in "$@"; do
  page=${item%%:*}; wait=${item#*:}; [ "$wait" = "$item" ] && wait=$WAIT
  [ "$page" = / ] && { path=/; name=index; } || { path="/$page/"; name=$(echo "$page" | sed 's#[^A-Za-z0-9-]#_#g'); }
  xcrun simctl openurl "$DEVICE" "http://localhost:$PORT$path"
  sleep "$wait"
  xcrun simctl io "$DEVICE" screenshot --type=jpeg "$OUT/$name.jpg" >/dev/null 2>&1 && echo "$OUT/$name.jpg"
done
