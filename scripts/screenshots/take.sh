#!/bin/bash
# 新しいシミュレータに架空のデータを入れて撮影する。macOS 専用。
#   take.sh <Hitokoyomi.app> <出力先>
set -euo pipefail

app=$1
mkdir -p "$2"
output=$(cd "$2" && pwd)
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
app_id=com.hitokoyomi.app
demo_id=com.hitokoyomi.democontacts

echo '== シミュレータを用意'
sdk=$(xcrun --sdk iphonesimulator --show-sdk-version)
runtime="com.apple.CoreSimulator.SimRuntime.iOS-${sdk//./-}"
device=$(xcrun simctl create Screenshots "${DEVICE:-iPhone 17}" "$runtime")
trap 'xcrun simctl delete "$device" || true' EXIT
xcrun simctl bootstatus "$device" -b
xcrun simctl spawn "$device" defaults write -g AppleLanguages -array ja
xcrun simctl spawn "$device" defaults write -g AppleLocale ja_JP
xcrun simctl shutdown "$device"
xcrun simctl bootstatus "$device" -b
xcrun simctl ui "$device" appearance "${APPEARANCE:-light}"

echo '== 架空の連絡先を入れる'
demo="$work/DemoContacts.app"
mkdir "$demo"
node "$here/demo.ts" contacts > "$demo/contacts.json"
cp "$here"/people/*.jpg "$demo/"
cp "$here/DemoContacts.swift" "$work/main.swift"
xcrun --sdk iphonesimulator swiftc -swift-version 5 -target "$(uname -m)-apple-ios17.0-simulator" "$work/main.swift" -o "$demo/DemoContacts"
plutil -create xml1 "$demo/Info.plist"
for pair in "CFBundleIdentifier=$demo_id" CFBundleExecutable=DemoContacts CFBundleName=DemoContacts CFBundlePackageType=APPL \
  CFBundleVersion=1 CFBundleShortVersionString=1.0 NSContactsUsageDescription=Demo; do
  plutil -insert "${pair%%=*}" -string "${pair#*=}" "$demo/Info.plist"
done
codesign --force --sign - "$demo"
xcrun simctl install "$device" "$demo"
xcrun simctl privacy "$device" grant contacts "$demo_id"
xcrun simctl launch --console-pty "$device" "$demo_id"
ids="$(xcrun simctl get_app_container "$device" "$demo_id" data)/Documents/ids.json"
test -s "$ids"

echo '== ひとこよみを入れ、架空の記念日を加える'
xcrun simctl install "$device" "$app"
xcrun simctl privacy "$device" grant contacts "$app_id"
documents="$(xcrun simctl get_app_container "$device" "$app_id" data)/Documents"
mkdir -p "$documents/SQLite" "$documents/anniversary-photos"
node "$here/demo.ts" anniversaries "$ids" "$documents/SQLite/hitokoyomi.db"
# アプリと同じく、全画面用と、短辺320ピクセルの一覧用（small-）を置く。絵はすべて縦長
for photo in "$here"/photos/*.jpg; do
  cp "$photo" "$documents/anniversary-photos/"
  sips --resampleWidth 320 "$photo" --out "$documents/anniversary-photos/small-$(basename "$photo")" > /dev/null
done

echo '== 撮影'
# 新しいシミュレータでは XCTest の初回起動に時間がかかる。画面ごとの待ち時間は flow.yaml のまま。
export MAESTRO_DRIVER_STARTUP_TIMEOUT="${MAESTRO_DRIVER_STARTUP_TIMEOUT:-300000}"
xcrun simctl status_bar "$device" override --time 9:41 --batteryState discharging --batteryLevel 100 --wifiBars 3 --cellularBars 4
result=0
(cd "$work" && maestro --device "$device" test --test-output-dir "$work/maestro" "$here/flow.yaml") || result=$?
# 失敗したときも、途中までの画像と最後の画面を残す
find "$work" -name '*.png' -not -path "$demo/*" -exec cp {} "$output/" \;
if [ "$result" -ne 0 ]; then
  xcrun simctl io "$device" screenshot "$output/failed.png" || true
  exit "$result"
fi
for name in birthdays anniversaries anniversary person calendar check-birthdates check-settings check-bright check-pastel \
  check-appearance check-appearance-menu check-appearance-dark; do test -s "$output/$name.png"; done
