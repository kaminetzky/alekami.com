#!/bin/sh
# Opens pages of the lab in Safari on a simulated iPhone and takes a picture of each, to check them in WebKit.
# usage: lab/tools/iphone.sh <out folder> <seconds to wait> <page> [<page> ...]      a page is a slug, or / for the index
# Needs Xcode. Nothing plays sound, because sound in the lab always waits for a tap.
cd "$(dirname "$0")/../.."
OUT=$1; WAIT=$2; shift 2
DEVICE=${DEVICE:-iPhone 18 Pro}
PORT=8793
mkdir -p "$OUT"
python3 -m http.server $PORT --directory lab/public --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER=$!
WAS=$(xcrun simctl list devices booted | grep -c "$DEVICE (")
finish() { kill $SERVER 2>/dev/null; [ "$WAS" = 0 ] && xcrun simctl shutdown "$DEVICE" 2>/dev/null; }
trap finish EXIT
until curl -s -o /dev/null "http://localhost:$PORT/"; do sleep .2; done
xcrun simctl boot "$DEVICE" 2>/dev/null
xcrun simctl bootstatus "$DEVICE" >/dev/null 2>&1
for page in "$@"; do
  name=$(echo "$page" | sed 's#^/$#index#; s#[^A-Za-z0-9-]#_#g')
  [ "$page" = / ] && path=/ || path="/$page/"
  xcrun simctl openurl "$DEVICE" "http://localhost:$PORT$path"
  sleep "$WAIT"
  xcrun simctl io "$DEVICE" screenshot --type=jpeg "$OUT/$name.jpg" >/dev/null 2>&1 && echo "$OUT/$name.jpg"
done
