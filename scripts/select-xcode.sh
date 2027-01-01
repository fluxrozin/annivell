#!/bin/bash
# 配布と撮影で同じ正式版を使う。ランナーの既定値が変わっても追従しない。
set -euo pipefail

version=27.2
export DEVELOPER_DIR="/Applications/Xcode_$version.app/Contents/Developer"
info=$(xcodebuild -version)
echo "$info"
test "$(head -1 <<< "$info")" = "Xcode $version"
sdk=$(xcrun --sdk iphoneos --show-sdk-version)
test "$sdk" = "$version"
test "$(xcrun --sdk iphonesimulator --show-sdk-version)" = "$version"
echo "iOS SDK $sdk"

echo "DEVELOPER_DIR=$DEVELOPER_DIR" >> "$GITHUB_ENV"
echo "IOS_SDK=$sdk" >> "$GITHUB_ENV"
build=$(awk '/^Build version / {print $3}' <<< "$info")
test -n "$build"
echo "build=$build" >> "$GITHUB_OUTPUT"
