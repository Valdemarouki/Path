#!/bin/bash
set -euo pipefail
work="$1"
arch="$(node -p 'process.arch')"
case "$arch" in
  x64) expected=b4667d820149e33a6f016d103de0fcf5d6f05b8297a204232a0d970c00b163a5 ;;
  arm64) expected=002b71efcf90e247317d3da486f2d4e51860e9c2889d49f33e229ab2268b0f3b ;;
  *) exit 2 ;;
esac
python3 release/macos/prepare.py "$work"
runtime="electron-v45.1.0-darwin-$arch.zip"
curl -fsSL --retry 4 "https://github.com/electron/electron/releases/download/v45.1.0/$runtime" -o "$work/$runtime"
echo "$expected  $work/$runtime" | shasum -a 256 -c -
mkdir "$work/Path.iconset"
for size in 16 32 128 256 512; do
  for scale in 1 2; do
    suffix=''; if [[ "$scale" == 2 ]]; then suffix='@2x'; fi
    px=$((size*scale))
    sips -z "$px" "$px" desktop/build/path.png --out "$work/Path.iconset/icon_${size}x${size}${suffix}.png" >/dev/null
  done
done
iconutil -c icns "$work/Path.iconset" -o "$work/Path.icns"
node release/macos/package.mjs "$work"
app="$work/out/Path-darwin-$arch/Path.app"
codesign --verify --deep --strict --verbose=2 "$app"
lipo -archs "$app/Contents/MacOS/Path"
/usr/libexec/PlistBuddy -c 'Print :LSMinimumSystemVersion' "$app/Contents/Info.plist"
mkdir "$work/image"
mv "$app" "$work/image/Path.app"
ln -s /Applications "$work/image/Applications"
name="Path-$arch"
if hdiutil create -fs HFS+ -volname Path -format UDZO -srcfolder "$work/image" "$work/$name.dmg" &&
   hdiutil verify "$work/$name.dmg"; then
  echo dmg > "$work/format"
else
  # The hosted Intel disk-image service can be unavailable. A ditto archive
  # preserves the same signed bundle, symlinks, executable bits and resources.
  ditto -c -k --sequesterRsrc --keepParent "$work/image/Path.app" "$work/$name.zip"
  unzip -tq "$work/$name.zip"
  echo zip > "$work/format"
fi
