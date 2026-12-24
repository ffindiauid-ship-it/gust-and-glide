#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "=== Gust & Glide — Debug APK Builder ==="

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 22+ is required. Install it from https://nodejs.org/"
  exit 1
fi

if ! command -v java >/dev/null 2>&1; then
  echo "Error: Java (JDK 21) is required to build the APK."
  echo "Tip: Or push to GitHub and use the 'Build Android Debug APK' workflow in the Actions tab."
  exit 1
fi

echo "[1/4] Installing dependencies..."
if [ -f package-lock.json ]; then
  npm ci --no-audit --no-fund
else
  npm install --no-audit --no-fund
fi

echo "[2/4] Building web game bundle..."
npm run lint
npm run build

echo "[3/4] Syncing Capacitor Android project..."
if [ ! -d android ]; then
  npx cap add android
fi
npx cap sync android

echo "[4/4] Building Debug APK with Gradle..."
chmod +x android/gradlew
(cd android && ./gradlew assembleDebug --no-daemon)

APK_SRC="android/app/build/outputs/apk/debug/app-debug.apk"
APK_OUT="Gust-And-Glide-debug.apk"
if [ -f "$APK_SRC" ]; then
  cp "$APK_SRC" "$APK_OUT"
  echo ""
  echo "Done! Your installable APK is ready at: $APK_OUT"
  ls -lh "$APK_OUT"
else
  echo "Error: Expected APK not found at $APK_SRC"
  exit 1
fi
