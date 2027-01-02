#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
sdk="${1:-iphonesimulator}"
case "$sdk" in
  iphonesimulator) triple=arm64-apple-ios16.0-simulator; target=aarch64-apple-ios-sim ;;
  iphoneos) triple=arm64-apple-ios16.0; target=aarch64-apple-ios ;;
  *) exit 2 ;;
esac
out="release/$sdk"
app="$out/Siam.app"
mkdir -p "$out"
test ! -e "$app" || { echo "Use a clean output directory"; exit 1; }
mkdir "$app"
cp -R dist "$app/web"
cp apple/Info.plist "$app/"
rustup target add "$target"
export SDKROOT="$(xcrun --sdk "$sdk" --show-sdk-path)"
rustc --edition 2021 --crate-type staticlib --target "$target" -Cpanic=abort -Copt-level=z apple/policy.rs -o "$out/libpolicy.a"
xcrun --sdk "$sdk" swiftc -swift-version 5 -parse-as-library -Osize -sdk "$SDKROOT" -target "$triple" -import-objc-header apple/policy.h apple/Siam.swift "$out/libpolicy.a" -o "$app/Siam"
if [[ "$sdk" = iphonesimulator ]]; then
  codesign --force --sign - "$app"
  udid=$(xcrun simctl list devices available -j | python3 -c 'import json,sys;print(next(d["udid"] for r,ds in json.load(sys.stdin)["devices"].items() if "iOS" in r for d in ds if "iPhone" in d["name"]))')
  xcrun simctl bootstatus "$udid" -b
  xcrun simctl install "$udid" "$app"
  xcrun simctl launch "$udid" org.devsquadpy.siam.preview --shelf-test
  home=$(xcrun simctl get_app_container "$udid" org.devsquadpy.siam.preview data)
  for i in {1..45}; do if [[ -f "$home/Documents/island.ok" ]]; then break; fi; sleep 1; done
  xcrun simctl io "$udid" screenshot "$out/simulator.png"
  grep PASS "$home/Documents/island.ok"
fi
