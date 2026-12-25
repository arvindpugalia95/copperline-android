#!/usr/bin/env bash
# Needs key/key.p12 (the workflow fetches it). Builds a signed APK with only the Android SDK tools (no Gradle). Usage: build-apk.sh <version name> <version code>
set -euo pipefail
SDK="${ANDROID_HOME:?}"; BT="$SDK/build-tools/$(ls "$SDK/build-tools" | grep -E '^[0-9.]+$' | sort -V | tail -1)"
PLAT="$SDK/platforms/$(ls "$SDK/platforms" | grep -E '^android-[0-9]+$' | sort -V | tail -1)/android.jar"
echo "tools $BT, platform $PLAT"
rm -rf out; mkdir -p out/classes out/assets out/gen out/dex; cp dist/index.html out/assets/
"$BT/aapt2" compile --dir android/res -o out/res.zip
"$BT/aapt2" link -o out/base.apk -I "$PLAT" --manifest android/AndroidManifest.xml -A out/assets --java out/gen \
  --min-sdk-version 26 --target-sdk-version 35 --version-name "$1" --version-code "$2" out/res.zip
javac -encoding UTF-8 --release 11 -cp "$PLAT" -d out/classes $(find android/java out/gen -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$PLAT" --output out/dex $(find out/classes -name '*.class')
(cd out/dex && zip -q ../base.apk classes.dex)
"$BT/zipalign" -f -p 4 out/base.apk out/aligned.apk
"$BT/apksigner" sign --ks key/key.p12 --ks-type PKCS12 --ks-pass pass:android --ks-key-alias app --out out/Copperline.apk out/aligned.apk
"$BT/apksigner" verify --verbose --print-certs out/Copperline.apk
"$BT/aapt2" dump badging out/Copperline.apk | head -8
