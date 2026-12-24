# Build Gust & Glide Android APK via GitHub Actions

Your existing **Gust & Glide** game is configured with **Capacitor `8.7.2`**, `package-lock.json` (`npm ci`), your custom rainbow kite icon & splash screens, fullscreen immersive play, Android Back button routing, and offline asset bundling inside the APK.

## Option 1 — Debug APK on GitHub Actions (No Keystore or Setup Required)

1. Push this project to your GitHub repository on the `main` branch.
2. Open the **Actions** tab on GitHub.
3. Click **Build Android Debug APK** (runs automatically on `main` pushes, or click **Run workflow** manually).
4. Once complete, open the run, scroll to **Artifacts**, and download **`Gust-And-Glide-debug-apk`**.
5. Unzip it to get **`Gust-And-Glide-debug.apk`** and install it on your Android device (allow "Install unknown apps" when prompted).

## Option 2 — Optional Signed Release APK on GitHub Actions

To generate a Play Store / signed release APK (`Gust-And-Glide-release.apk`) via `.github/workflows/android-release-apk.yml`:

1. Create a release keystore locally with `keytool` and Base64-encode it.
2. In your GitHub repo go to **Settings → Secrets and variables → Actions** and add these 4 secrets:
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
3. Open **Actions → Build Android Signed Release APK (Optional) → Run workflow** and download **`Gust-And-Glide-release-apk`**.

## Option 3 — Local Build

- **Windows:** Double-click **`build-apk.bat`** → outputs `Gust-And-Glide-debug.apk`
- **macOS / Linux / Git Bash:** Run **`./build-apk.sh`** → outputs `Gust-And-Glide-debug.apk`
- **Manual commands:**
  ```bash
  npm ci
  npm run lint
  npm run build
  npx cap sync android
  cd android && ./gradlew assembleDebug
  ```
