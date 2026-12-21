#!/bin/zsh
set -eu
cd "$(dirname "$0")"
app="啾啾小院.app/Contents"
mkdir -p "$app/MacOS" "$app/Resources/pet/assets"
swiftc -O -module-cache-path "${TMPDIR:-/tmp}/budgie-swift-cache" native/main.swift native/Displays.swift -o "$app/MacOS/Budgies"
cp web/*.js web/*.css web/*.html "$app/Resources/pet/"
cp web/THREE-LICENSE.txt "$app/Resources/pet/"
cp web/assets/views.js "$app/Resources/pet/assets/"
cp native/Info.plist "$app/"
swift -module-cache-path "${TMPDIR:-/tmp}/budgie-swift-cache" native/icon.swift "$app/Resources/Budgies.icns"
codesign --force --sign - "啾啾小院.app"
