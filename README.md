# Copperline for Android

An original 3D cable-swinging game with full Xbox controller and touch support. Download **Copperline.apk** from the latest release and open it on an Android 8+ phone.

- `src/` the game (three.js, everything generated in code). Three long files are stored in pieces in `src/parts/` and joined by `build.mjs`
- `android/` the small Android app that shows it full screen, offline
- Every push to `main` builds the APK, plays it on a virtual phone and publishes a release

The signing key lives in a draft release called **signing-key**, visible only to the repo owner. Do not delete or publish it: without it, updates cannot install over the old version.
