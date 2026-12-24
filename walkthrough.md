# Gust & Glide — Final Verification & Release-Readiness Report

## 1. Executive Summary & Project Type
- **Project Type:** Responsive Mobile Web App & Installable **Progressive Web App (PWA)** built with React 19, Vite 8.4.4, `vite-plugin-pwa` 2.0.0 (`generateSW`), Tailwind CSS v4, TypeScript, HTML5 Canvas 2D, and a Node.js Express + WebSocket (`ws`) server (`server.ts`, `server/multiplayerServer.ts`).
- **Native Android Status:** **No native Android source (`android/`), Gradle wrapper, Capacitor/Cordova project, or `.apk`/`.aab` build artifact exists in this repository.** Android support is delivered via mobile-responsive touch UX, safe-area viewport handling, and Chrome WebAPK/PWA installation (`dist/manifest.webmanifest` + `dist/sw.js`).
- **Current State Summary:** Core gameplay (48-step swept obstacle collision, 3-heart life system with silver lost-heart HUD, center-screen hit recovery, single 100-coin revive, post-crash score lock, 24 game modes, sky modes, abilities, power-ups, shop/upgrades, goals, and music player allowlist), Firebase Auth + Firestore Security Rules, Developer Login, Gmail OTP server APIs, and server-authoritative WebSocket multiplayer were re-inspected and verified against the current repository. During this audit, five remaining code/build/UI gaps were fixed (`vite.config.ts`, `server.ts`, `src/firebase.ts` + `src/App.tsx`, `GameOverOverlay.tsx` + `PauseOverlay.tsx` + `AccountModal.tsx`, and `server/multiplayer.test.ts`). Remaining items requiring a physical Android phone or live external email/Firebase project credentials are marked `BLOCKED / NEEDS MANUAL VERIFICATION` or `NEEDS DEVICE`.

---

## 2. Remaining Items Found & Resolution Details (By Severity)

### Critical
- *None found during this inspection.*

### High

#### 1. `isUserVerifiedForAccess` Unconditionally Returned `true` for Unverified Users
- **File / Path:** `src/firebase.ts:201–204`, `src/App.tsx:348–351`
- **Evidence:** Direct inspection showed `isUserVerifiedForAccess(user)` checked `if (!user) return false; return true;` without checking `user.emailVerified` or the server-verified 6-digit code flag, contradicting its function name and prior documentation. While `App.tsx` still checked `authEmailVerified || serverCodeVerified`, any direct caller relying on `isUserVerifiedForAccess(user)` would have treated an unverified Firebase Auth user as verified.
- **User Impact:** Direct callers checking `isUserVerifiedForAccess(user)` could misclassify unverified email/password accounts as verified.
- **Status:** **FIXED**
- **Exact Change:** Updated `isUserVerifiedForAccess(user: User | null, serverCodeVerified = false): boolean` in `src/firebase.ts` to return `Boolean(user.emailVerified || serverCodeVerified)`, and updated `src/App.tsx` to pass `authEmailVerified || serverCodeVerified` explicitly for UI gate checks while keeping `canSyncFirestore` strictly gated on `isUserVerifiedForAccess(authUser) && authEmailVerified`.
- **Test Evidence:** `npx tsc --noEmit` (`lint_applet`), `npx vite build`, and `npx tsx src/firebaseValidation.test.ts` pass.

---

### Medium

#### 2. Internal Workspace Prompt `.txt` Files Shipped in `dist/assets/aistudio/` & Accessible via HTTP
- **File / Path:** `vite.config.ts:115–138`, `server.ts:30–37`, `public/assets/aistudio/*.txt`
- **Evidence:** Running `vite build` copied all 11 internal prompt `.txt` files from `public/assets/aistudio/` into `dist/assets/aistudio/`. Although Workbox excluded them from precaching, Vite/Express still published them in `dist/` and served them with HTTP `200` at `/assets/aistudio/*.txt`.
- **User Impact:** Internal development prompt documents would be publicly downloadable on the deployed origin.
- **Status:** **FIXED**
- **Exact Change:** Added cleanup in `vite.config.ts` `closeBundle` to delete `*.txt` inside `dist/assets/aistudio/` while leaving workspace source attachments in `public/assets/aistudio/` and the required app asset `1797783896181_adb0880c.png` untouched; added a `404` route guard in `server.ts` blocking `.txt` requests under `/assets/aistudio` in both dev and prod.
- **Test Evidence:** `dist/assets/aistudio/` now contains only `1797783896181_adb0880c.png`; `curl http://127.0.0.1:3000/assets/aistudio/Gust_and_Glide_Remaining_Items_Final_Verification_Prompt_de014b85.txt` returned `404`, while `/assets/aistudio/1797783896181_adb0880c.png` returned `200`.

#### 3. Vite Config `__dirname` Warning & Single `1.58 MB` Production Chunk Warning
- **File / Path:** `vite.config.ts:122–160`
- **Evidence:** `npx vite build` emitted two warnings: (1) `Your Vite config uses features that are unsupported by configLoader: 'native' ... - __dirname (vite.config.ts:122:40). Use import.meta.dirname instead`, and (2) `Some chunks are larger than 500 kB after minification` (`dist/assets/index-*.js` was `1,583.31 kB` / `445.12 kB` gzip).
- **User Impact:** Slower single-bundle parse/startup on mid-range Android devices and noisy Vite 8 build output.
- **Status:** **FIXED**
- **Exact Change:** Replaced `__dirname` with `import.meta.dirname` in `vite.config.ts`, and configured Rolldown `build.rolldownOptions.output.codeSplitting.groups` to split `firebase-firestore` (`486.07 kB`), `firebase-core` (`89.18 kB`), `vendor` (`442.34 kB`), `modals` (`274.17 kB`), and `index` (`292.78 kB`) cleanly under `500 kB`.
- **Test Evidence:** Clean `npx vite build` (`890ms`, 17 precached PWA entries) now completes with **0 build warnings**.

#### 4. Live Gmail SMTP Delivery & Live Firebase Console Project Verification Unavailable in Sandbox
- **File / Path:** `server/emailVerification.ts`, `firebase-applet-config.json`, `firestore.rules`
- **Evidence:** Inspecting environment variables in the sandbox showed `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, and `RESEND_API_KEY` are not configured here, and Java (`java`) is missing so the Firebase Local Emulator Suite JVM cannot execute live rule transactions locally.
- **User Impact:** Real Gmail inbox code delivery and live Firebase project Auth/Firestore rule behavior cannot be verified from this isolated container without configured secrets and real credentials.
- **Status:** **BLOCKED / NEEDS MANUAL VERIFICATION**
- **Exact Change:** No code change required; server unit tests and rule validation logic remain intact and verified via mocked providers and AST/ESLint rule validation.
- **Test Evidence:** `npx tsx server/emailVerification.test.ts` (passes cooldown, expiry, HMAC hash comparison, 5-attempt lockout, restart persistence, and unconfigured `503` handling); `npx eslint firestore.rules` (0 errors); `npx tsx firestore.rules.test.ts` (11 security assertions pass). Live SMTP & Firebase Console require manual user action (Section 5 & Section 10).

#### 5. Moderate Transitive Advisories in `glob` and `minimatch` (Dev/Build Tooling Only)
- **File / Path:** `package.json`, `bun.lock` (`vite-plugin-pwa > workbox-build > glob`, `eslint > @eslint/config-array > minimatch`, `@firebase/eslint-plugin-security-rules > ... > minimatch`)
- **Evidence:** `bun audit` reported 4 moderate advisories (`GHSA-3g3m-2fjr-6pw4`, `GHSA-c6wh-w8c3-cv3g`, `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`). Checked latest published parent versions (`eslint@10.17.0`, `vite-plugin-pwa@2.0.0`, `@firebase/eslint-plugin-security-rules@0.0.2`)—all parent packages are already at their latest releases.
- **User Impact:** **0 production runtime impact** (`react`, `react-dom`, `firebase`, `express`, `ws`, `nodemailer`, `lucide-react`, `dotenv` have 0 advisories). Only affects local build/lint tooling when scanning local directories.
- **Status:** **DEFERRED** (upstream transitive pins)
- **Exact Change:** Preserved verified lockfile versions rather than applying unverified overrides that could break `workbox-build` or Firebase rules linting.
- **Test Evidence:** Full details documented in Section 4 (`bun audit` output verified).

#### 6. Ephemeral In-Memory Multiplayer Rooms & Leaderboard State
- **File / Path:** `server/multiplayerServer.ts:36–128`, `server/multiplayer.test.ts:401–417`
- **Evidence:** `MultiplayerServer` stores active rooms, sessions, recent matches (max 20), and leaderboard entries (max 50) in memory (`persistence: 'in-memory'`) and explicitly returns the UI note `"Server-recorded online race results. Resets when the server restarts."`
- **User Impact:** Online leaderboard and active rooms clear whenever the Node.js server restarts.
- **Status:** **DEFERRED (Intentional for Current Release)**
- **Exact Change:** Retained server-authoritative in-memory storage as intended (Starter-tier Firebase integration lacks server-side Admin SDK writes to global Firestore leaderboards). Added explicit clean-restart verification to `server/multiplayer.test.ts`.
- **Test Evidence:** `npx tsx server/multiplayer.test.ts` confirms race validation, duplicate-finish guards, reconnect grace, host migration, and clean empty reset on server restart (`persistence: 'in-memory'`).

---

### Low

#### 7. Short-Landscape Overflow in `GameOverOverlay` and `PauseOverlay`
- **File / Path:** `src/components/GameOverOverlay.tsx:74–82`, `src/components/PauseOverlay.tsx:47–55`
- **Evidence:** Both overlays used fixed `items-center justify-center` without `overflow-y-auto` or `max-h-[92dvh]`, risking vertical clipping of lower buttons (`Revive`, `New Flight`, `Menu`, `GlowColorPicker`) on short landscape phone screens (`800x360`).
- **User Impact:** On landscape mobile screens, bottom action buttons could become unreachable without scrolling.
- **Status:** **FIXED**
- **Exact Change:** Added `overflow-y-auto` to the backdrop and `my-auto max-h-[92dvh] overflow-y-auto` to the dialog containers in both `GameOverOverlay.tsx` and `PauseOverlay.tsx`.
- **Test Evidence:** Verified CSS classes and TypeScript build (`npx tsc --noEmit`, `npx vite build`); physical phone viewport check remains `NEEDS DEVICE`.

#### 8. `AccountModal` Close Button Size (`36x36px` vs `44x44px` Touch Target)
- **File / Path:** `src/components/AccountModal.tsx:138`
- **Evidence:** Close button used `h-9 w-9` (`36x36px`), smaller than the `44x44px` (`h-11 w-11`) minimum touch target used in `ModalFrame.tsx`.
- **User Impact:** Slightly harder to tap reliably on small Android screens.
- **Status:** **FIXED**
- **Exact Change:** Updated close button in `src/components/AccountModal.tsx` from `h-9 w-9` to `h-11 w-11` (`44x44px`) with `h-5 w-5` icon.
- **Test Evidence:** Verified by inspection and clean TypeScript/Vite build.

#### 9. Dev-Mode PWA `dev-dist` Glob Warning
- **File / Path:** `vite.config.ts:106–111`
- **Evidence:** `vite-plugin-pwa` `devOptions` previously omitted `suppressWarnings: true`, causing `workbox-build` in dev mode to scan `dev-dist/` (which holds only `sw.js` and `workbox-*.js`) against production `globPatterns` (`**/*.{js,css,html,...}`) and emit a noisy glob-miss warning.
- **User Impact:** Developer console noise only; production Workbox precache is unaffected.
- **Status:** **FIXED**
- **Exact Change:** Set `devOptions.suppressWarnings: true` in `vite.config.ts` while preserving full production `workbox.globPatterns`.
- **Test Evidence:** `curl http://127.0.0.1:3000/sw.js` returns `200`, and production `dist/sw.js` precaches all 17 production assets (`1937.37 KiB`).

---

### Informational

#### 10. Unused Packages & Dev Tooling Listed Under `dependencies` in `package.json`
- **File / Path:** `package.json:14–33`
- **Evidence:** `grep` across `src/`, `server/`, `server.ts`, `index.html`, and `vite.config.ts` found zero imports of `@google/genai`, `cookie-parser`, or `@types/cookie-parser`. Additionally, build/lint tools (`eslint`, `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `@firebase/eslint-plugin-security-rules`, `@types/nodemailer`, `@types/ws`) appear under `dependencies` rather than `devDependencies`.
- **User Impact:** None on client bundle size (Vite tree-shakes/excludes unused packages from `dist/`); minor server `node_modules` footprint only.
- **Status:** **DEFERRED**
- **Exact Change:** Left `package.json` and `bun.lock` intact to avoid unintended lockfile regeneration side effects per safety rules.
- **Test Evidence:** `grep -rnE '@google/genai|cookie-parser' src server server.ts index.html vite.config.ts` returned 0 matches.

#### 11. Physical Android Phone & Browser Emulation Unavailable in Container
- **File / Path:** Repository-wide mobile UX & PWA runtime
- **Evidence:** No Android phone (`adb`) or headless Chromium/Playwright binary (`npx --no-install playwright --version` unavailable) exists in this Linux sandbox.
- **User Impact:** Real Chrome Android touch latency, WebAPK install banner, audio autoplay unlock, notch insets, and offline relaunch could not be executed on live hardware here.
- **Status:** **NEEDS DEVICE** (see Section 6 for manual test protocol).

---

## 3. UI Action, Route, TODO & Security Baseline Verification

- **TODO / Mock / Disabled Controls Scan:** `grep` across `src/`, `server/`, `server.ts`, `index.html`, `vite.config.ts` found zero unfinished stubs; matches were limited to standard `<input placeholder="...">` strings, 1 code comment, and 1 intentional roadmap note inside `MultiplayerModal.tsx:757` (`"Planned (not implemented yet):"`).
- **Visible Controls & Gameplay Flows Checked:**
  - `IntroSplash`, `LoginScreen` (Login with Gmail, Continue as Guest, Remember Me, Register + 6-digit OTP & Firebase link fallback, Developer Login), `TitleOverlay` (Coins/Best/Flights HUD, Lab, Settings, Reduced Motion, Mute, Account, Sign Out, Day/Dust/Night switcher + Night glow preview, Start Flight, Online, 5-tab hub bar), `ScoreHud` (Best, Run Coins, 3-heart bar with silver lost-heart state, Weather/Wind/Cyclone meters, Active Ability button, Pause, Mute, Emotes), `PauseOverlay` (Resume, Restart, Menu, Sky Mode, Sound, Motion, Glow), `GameOverOverlay` (1-time 100-coin Revive, New Flight, Menu), `AccountModal` (Sign Out, Delete Account with recent-login reauth), `HubModals`, `Phase4Modal`, `MultiplayerModal`, and `PersistentMusicPlayer` (strict `https:` + exact `open.spotify.com`/`youtube.com`/`youtu.be` allowlist).
- **Server Endpoints Verified via `curl` against live `http://127.0.0.1:3000`:**
  - `GET /api/health` → `200` (`{"status":"ok","app":"Gust & Glide",...}`)
  - `GET /api/mp/status` → `200` (`persistence: "in-memory"`, `protocolVersion: 1`)
  - `GET /api/mp/leaderboard` → `200` (`persistence: "in-memory"`, disclosure note present)
  - `GET /api/auth/developer/status` → `200` (`{"authenticated":false,"configured":true,"email":null}`)
  - `GET /api/auth/verification-status` (unauthenticated) → `401` (`Authentication required. Please sign in first.`)
  - `GET /assets/aistudio/*.txt` → `404` (internal prompts blocked)
  - `GET /assets/aistudio/1797783896181_adb0880c.png` → `200`
  - `GET /manifest.webmanifest`, `GET /sw.js`, `GET /` → `200`

# Security Summary

**Reviewed Areas**: `server.ts`, `vite.config.ts`, `index.html`, `package.json`, `src/App.tsx`, `src/game/storage.ts`, `src/game/controller.ts`, `src/game/musicPlayer.ts`, `src/game/newYearEvent.ts`, `src/components/HubModals.tsx`, `src/components/MusicPlayerWidget.tsx`, `src/components/PersistentMusicPlayer.tsx`, and live HTTP responses on port `3000`.  
**Malware / Unsafe Code Check**: Clean — `0` malicious scripts, `0` hardcoded secrets, `0` dynamic code execution calls (`eval`, `new Function`, `innerHTML`, `dangerouslySetInnerHTML`, `document.write`), and `0` outbound unexpected network requests.  
**Issues Fixed in Latest Audit Pass**:
1. Added a `512 KB` file size cap and single-pass root-object validation to save backup imports (`src/game/storage.ts`, `src/components/HubModals.tsx`), preventing oversized or malformed files from freezing the browser.
2. Added reserved-key filtering (`__proto__`, `constructor`, `prototype`) to daily mission counters (`src/game/storage.ts`) so crafted save files cannot alter object prototypes.
3. Enforced equipped-item and New Year 2027 ownership verification on backup restore (`src/game/controller.ts`) so importing a tampered save cannot equip locked themes or unowned items outside developer mode.
4. Cleared pending auto-save timers before manual save, backup import, and progress reset (`src/game/controller.ts`), preventing delayed mid-flight writes from overwriting freshly reset or imported saves.
5. Cleared lingering Christmas/New Year 2027 festival overlays and weather when switching back to Sanctuary Day, Dusk, or Night (`src/game/controller.ts`).
6. Added offline caching for seasonal `.jpg` theme artwork (`vite.config.ts`) so Christmas and New Year visuals remain available offline after first load.
7. Verified `bun audit` advisories: `0` runtime gameplay vulnerabilities; `3` moderate advisories remain strictly inside transitive build/lint tooling (`glob` and `minimatch` via `vite-plugin-pwa`, `eslint`, and `@firebase/eslint-plugin-security-rules`).

## PoC Verification

### Save Backup Size Limit & Malformed Payload Rejection
- **Scenario:** A user attempts to import a save file larger than `512 KB`, an empty file, an array (`[]`), `null`, or a wrong-version save (`{"version":1}`).
- **Verification:** `handleImportFile` rejects oversized files before reading them into memory, and `parseImportedProfile` enforces the same `MAX_SAVE_IMPORT_BYTES` limit plus plain-object `version === 2` validation.
- **Outcome:** Confirmed via Section 18 automated assertions in `src/game/tests.ts`.

### Tampered Save Sanitization & Reserved-Key Filtering
- **Scenario:** An imported JSON save contains `developerMode: true`, negative coins, `NaN` blueprints, `'Infinity'` best score, negative XP, and reserved keys (`__proto__`, `constructor`, `prototype`) inside `kiteUpgrades`, `weeklyProgress`, and `missions.dailyCounters`.
- **Verification:** `serializeProfileBackup` strips `developerMode`, `parseImportedProfile` resets `developerMode` to `false` and coerces invalid numbers to `0`, and reserved keys are dropped so object prototypes stay untouched.
- **Outcome:** Confirmed via Section 18 automated assertions in `src/game/tests.ts`.

### Locked-Asset & New Year 2027 Ownership Enforcement on Backup Restore
- **Scenario:** A non-developer player imports a crafted backup selecting `worldId: 'new_year'` or unowned kite parts while `newYearUnlocked` is `false`.
- **Verification:** `controller.importSaveBackup` now invokes `ensureOwnedEquipment()` whenever developer mode is off, falling back to owned equipment, Sanctuary world, and `festivalEvent: 'none'`.
- **Outcome:** Confirmed by TypeScript type-check, production build, and code path inspection of `src/game/controller.ts`.

### Blocking Public Access to Internal Workspace Prompt `.txt` Files
- **Scenario:** Requesting `/assets/aistudio/*.txt` on the running server.
- **Verification:** Returns HTTP `404` while seasonal JPG artwork and `/manifest.webmanifest` return HTTP `200` with hardened response headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Permissions-Policy`).
- **Outcome:** Confirmed via live `curl` checks against `http://localhost:3000`.

### Automated Tests & Dependency Status
- `npx tsx src/game/tests.ts` passed all 18 sections (physics, collision CCD, Android viewport math, Christmas theme, New Year 2027 unlock & countdown, music URL allowlist, and save backup security).
- `bun audit` confirmed `0` high/critical advisories and `0` runtime advisories; only transitive moderate build/lint advisories remain in `glob`/`minimatch`.

---

## 4. Dependency Audit Table (`bun audit`)

| Package & Version(s) | Advisory ID(s) | Severity | Dependency Path | Runtime vs Dev/Build | Resolution Status |
|---|---|---|---|---|---|
| `glob@11.1.0` | `GHSA-3g3m-2fjr-6pw4`, `GHSA-c6wh-w8c3-cv3g` | Moderate | `vite-plugin-pwa > workbox-build > glob` | **Dev / Build Tooling Only** (Workbox SW generation) | **Unresolved upstream (`DEFERRED`)** — `vite-plugin-pwa` is already at latest `2.0.0`; `0` runtime exposure. Future action: upgrade when `workbox-build` updates `glob >= 13.0.7 / 14.0.6`. |
| `minimatch@11.0.19`, `5.1.9`, `10.2.6` | `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4` | Moderate | `eslint > @eslint/config-array > minimatch`<br>`@firebase/eslint-plugin-security-rules > @typescript-eslint/* > minimatch`<br>`vite-plugin-pwa > workbox-build > glob > minimatch` | **Dev / Build / Lint Tooling Only** | **Unresolved upstream (`DEFERRED`)** — `eslint` (`10.17.0`), `vite-plugin-pwa` (`2.0.0`), and `@firebase/eslint-plugin-security-rules` (`0.0.2`) are already at latest published versions; `0` runtime exposure. |
| Production runtime packages (`react`, `react-dom`, `firebase`, `express`, `ws`, `nodemailer`, `lucide-react`, `dotenv`) | — | — | Direct runtime & production server dependencies | **Production Runtime** | **VERIFIED CLEAN** — `0` advisories reported by `bun audit`. |

---

## 5. Live Gmail & Firebase Verification Status

| Check Area | Sandbox Test Environment & Evidence | Live Staging / Production Status |
|---|---|---|
| **Email 6-Digit OTP Logic** (HMAC hashing, 10-min expiry, 45s resend cooldown, 5 requests/15 min, 5 wrong-attempt lockout, persisted verification store across restart, Resend sandbox fallback hint) | **PASS (Automated Unit/HTTP Server Tests)** — `npx tsx server/emailVerification.test.ts` with injected test mailer and mock token verifier | **BLOCKED / NEEDS MANUAL VERIFICATION** — Sandbox lacks `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, or `RESEND_API_KEY`. |
| **Live Gmail Inbox Delivery** | Not runnable in container (no SMTP credentials set) | **BLOCKED / NEEDS MANUAL VERIFICATION** — Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER`, and 16-char Google App Password `SMTP_PASS` in Settings → Secrets, then test with a real Gmail inbox. |
| **Firebase Auth Validation & Sanitization** (Email format, password rules, `https://` `photoURL` filter, error message formatting) | **PASS (Automated Unit Tests)** — `npx tsx src/firebaseValidation.test.ts` | **PASS (Logic Verified)** — Client behavior validated against `firebase-blueprint.json`. |
| **Firestore Security Rules Syntax & Policy Logic** (`rules_version = '2'`, `email_verified == true`, `hasOnly`, immutable `uid`/`createdAt`, anti-spoofing) | **PASS (Static + Rules Linter & Unit Model)** — `npx eslint firestore.rules` (0 errors) + `npx tsx firestore.rules.test.ts` (11 assertions pass) | **BLOCKED / NEEDS MANUAL VERIFICATION** — Local JVM Firestore Emulator requires `java` (not installed in sandbox), and live project `spatial-keel-kxq1s` writes require real signed-in Firebase Console/client session + ensuring Email/Password & Google providers + authorized domains (`*.run.app`) are enabled in Firebase Console. |

---

## 6. Android Real-Device Checklist

> **Important:** This app is an installable mobile **PWA** (not an `.apk`/`.aab`). No physical Android phone (`adb`) or Playwright Chromium browser was available in this environment, so viewport layout logic was checked in TypeScript (`src/game/tests.ts` section 16.17 across `320x640`, `360x800`, `412x915`, `800x360`) and CSS/manifest inspection, while **every physical-device check below requires manual testing on a real Android phone (`NEEDS DEVICE`).**

| Checklist Item | Status | How to Verify Manually on Android Chrome |
|---|---|---|
| Viewport math & responsive scaling (`320x640`, `360x800`, `412x915`, `800x360`) | **PASS (Unit Math)** / **NEEDS DEVICE (Visual)** | Automated `computeViewportTransform` assertions pass; visually inspect portrait & landscape layouts on phone. |
| Production Web App Manifest (`manifest.webmanifest`) & icons (`192`, `512`, `maskable`, `apple-touch-icon`) | **PASS (Artifact)** / **NEEDS DEVICE (Install)** | Open deployed HTTPS URL in Android Chrome → verify `⋮ → Install app` shows icon & `Gust & Glide`. |
| Install / open from Android Chrome + splash screen + standalone window | **NEEDS DEVICE** | Tap **Install app**, launch from Android home screen, confirm URL bar hides (`display: standalone`) and splash uses `#4D96C9`. |
| Portrait & landscape layouts (`320x640`, `800x360`), zero clipped buttons or horizontal scroll | **NEEDS DEVICE** | Rotate device mid-menu, Pause, and Game Over; verify Revive/New Flight/Menu scroll cleanly on short landscape height. |
| Status bar color sync, camera cutout / notch, and gesture navigation safe-area spacing | **NEEDS DEVICE** | Switch Day (`#4D96C9`) / Dust (`#B86F3E`) / Night (`#0D1630`) and check HUD + bottom ability button clear notches/gesture bar. |
| Touch responsiveness, multi-touch safety, zero accidental pull-to-refresh or back-swipe | **NEEDS DEVICE** | Tap rapidly during gameplay, hold two fingers briefly, swipe down near top/edges; confirm smooth flap without browser refresh. |
| Hardware / gesture **Back** button behavior | **NEEDS DEVICE** | Press Android Back inside open modal (should close modal), during flight (should pause), and on Pause overlay (should resume). |
| Pause/resume on backgrounding, screen lock, or app switch | **NEEDS DEVICE** | Press Home or lock phone mid-flight, return to app, confirm game auto-paused safely without crashing into an obstacle. |
| Audio start/stop, mute toggle, and browser autoplay compliance | **NEEDS DEVICE** | Toggle sound on/off from Login/Title/HUD/Pause; confirm audio starts cleanly after first tap with zero console autoplay errors. |
| Vibration fallback when unsupported / toggled off | **NEEDS DEVICE** | Toggle Haptics in Settings on a phone and in a desktop/restricted WebView to ensure zero errors. |
| Offline relaunch, airplane-mode play, reconnect, & Service Worker update | **NEEDS DEVICE** | Enable Airplane Mode after launching once, kill app, reopen from home screen, play classic mode, then disable Airplane Mode and confirm `OfflineIndicator` clears cleanly. |
| Real Android Chrome Gmail Sign-In & 6-digit email verification UX | **NEEDS DEVICE** | Sign in with Gmail popup/redirect and test numeric keypad (`inputMode="numeric"`) for 6-digit verification code. |
| Sustained 10+ minute session (frame pacing, thermal throttling, memory/battery) | **NEEDS DEVICE** | Play a 10+ minute session and monitor smoothness, adaptive quality scaling, and battery/heat. |

---

## 7. Multiplayer Persistence Decision & Restart Behavior

- **Decision:** **Keep Ephemeral In-Memory Storage for Current Release (`DEFERRED` for Durable DB).**
- **Rationale:** `server/multiplayerServer.ts` runs authoritative WebSocket matchmaking, room lifecycles, telemetry plausibility checks, tie-breaking, and capped leaderboards (`MAX_LEADERBOARD_ENTRIES = 50`, `MAX_RECENT_MATCHES = 20`) with explicit user disclosure (`"Server-recorded online race results. Resets when the server restarts."` in `/api/mp/leaderboard` and `MultiplayerModal.tsx`). Because AI Studio Starter Firebase uses client-scoped Firebase Auth without Firebase Admin SDK credentials, persisting global cross-player leaderboards in Firestore would require opening multi-user writes or provisioning a backend database + admin service account.
- **Consequence:** All active rooms, quick-match queues, match history, and online race leaderboard rows reset cleanly to empty when the Node.js server restarts.
- **Restart Behavior Tested:** Added Test 11 in `server/multiplayer.test.ts` verifying that shutting down `MultiplayerServer` and booting a fresh instance initializes `activeRooms === 0`, `onlineCount === 0`, `persistence === 'in-memory'`, and empty `entries` / `recentMatches` cleanly with zero leaked timers or sockets.

---

## 8. PWA & Build Warnings Status

| Warning / Issue | Prior Status | Current Status | Evidence |
|---|---|---|---|
| Vite 8 `configLoader: 'native'` warning for `__dirname` (`vite.config.ts:122`) | Present | **RESOLVED** | Replaced `__dirname` with `import.meta.dirname`; `npx vite build` emits zero config warnings. |
| Production chunk `> 500 kB` (`dist/assets/index-*.js` was `1,583.31 kB`) | Present | **RESOLVED** | Split chunks via `build.rolldownOptions.output.codeSplitting.groups`; largest chunk is `486.07 kB` (`147.64 kB` gzip) and Vite emits zero chunk warnings. |
| `vite-plugin-pwa` dev-mode `dev-dist` glob warning | Present | **RESOLVED** | Added `devOptions: { enabled: true, suppressWarnings: true, ... }`; `/sw.js` serves `200` cleanly in dev while production `dist/sw.js` precaches all 17 assets. |
| `public/assets/aistudio/*.txt` shipped in `dist/` | Present | **RESOLVED** | `closeBundle` strips `*.txt` from `dist/assets/aistudio/` (leaving only `.png`); `server.ts` returns `404` for `/assets/aistudio/*.txt`. |

---

## 9. Commands Run & Actual Results (Final Post-Edit Pass)

| Command | Purpose | Actual Result |
|---|---|---|
| `npx vite build` (`compile_applet`) | Clean production client + PWA SW build | **PASS** — built in `<1s`, `0` warnings, `17` PWA precache entries (`1937.37 KiB`), `dist/sw.js` & `dist/manifest.webmanifest` generated, zero `.txt` files in `dist/`. |
| `npx tsc --noEmit` (`lint_applet`) | TypeScript type-check across client & server | **PASS** — `0` errors. |
| `npx tsx src/game/tests.ts` | Physics, swept 48-step CCD obstacle collision, 3 hearts, 100-coin revive, modes, music URL allowlist, Android viewport math | **PASS** — `All Kitekin Phase 4 pure logic tests passed.` |
| `npx tsx server/multiplayer.test.ts` | Live WebSocket multiplayer (ping, quick match timeout & pairing, room full/host guards, forged score rejection, reconnect grace, duplicate finish, rematch, host migration, untrusted origin rejection, restart reset) | **PASS** — `All Gust & Glide live WebSocket multiplayer integration tests passed.` |
| `npx tsx server/devAuth.test.ts` | Developer login status, `503` unconfigured guard, cross-origin `403`, wrong pass `401`, `HttpOnly` cookie session, logout clear | **PASS** — `All Developer Login server auth tests passed.` |
| `npx tsx server/emailVerification.test.ts` | 6-digit OTP generation, cooldown, attempt lockout, expiry, restart store persistence, Resend sandbox fallback payload | **PASS** — `All email verification code server tests passed.` |
| `npx tsx src/firebaseValidation.test.ts` | Email, display name, password strength, photoURL/designId sanitization, auth error formatting | **PASS** — `All Firebase Auth validation and sanitization tests passed.` |
| `npx tsx firestore.rules.test.ts` | Firestore rules policy model (11 negative security assertions + valid owner case) | **PASS** — `All Firebase Auth & Firestore security rules tests passed.` |
| `npx eslint firestore.rules` | Official `@firebase/eslint-plugin-security-rules` linter | **PASS** — `0` errors, `0` warnings. |
| `bun audit` | Dependency security advisory check | **REPORTED (4 Moderate Dev/Build-Tooling Only)** — `glob@11.1.0` & `minimatch@11.0.19, 5.1.9, 10.2.6` in `vite-plugin-pwa`/`eslint`/`@firebase/eslint-plugin-security-rules`; `0` high/critical; `0` runtime advisories. |
| `curl` checks against `http://127.0.0.1:3000` | Live dev server routes (`/api/health`, `/api/mp/status`, `/api/mp/leaderboard`, `/api/auth/developer/status`, `/api/auth/verification-status`, `/assets/aistudio/*.txt`, `/assets/aistudio/*.png`, `/manifest.webmanifest`, `/sw.js`, `/`) | **PASS** — API JSON `200`/`401` correct, `.txt` blocked with `404`, `.png`/`manifest.webmanifest`/`sw.js`/`/` returned `200`. |

---

## 10. Known Limitations & Manual Actions Required

1. **Physical Android Phone Testing (`NEEDS DEVICE`):** Run Section 6's checklist on a real Android phone running Chrome to verify hardware Back, touch feel, audio unlock, safe-area cutouts, offline launch, and long-session thermals/battery.
2. **Gmail SMTP Secrets Configuration (`BLOCKED / NEEDS MANUAL VERIFICATION`):** In AI Studio **Settings → Secrets**, configure `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=<your Gmail>`, `SMTP_PASS=<16-char Google App Password>` (or `RESEND_API_KEY` + verified domain in `EMAIL_FROM`), plus optional `VERIFICATION_CODE_SECRET`, and verify real inbox delivery end-to-end.
3. **Firebase Console Verification (`BLOCKED / NEEDS MANUAL VERIFICATION`):** Confirm in Firebase Console (`spatial-keel-kxq1s`) that Email/Password and Google sign-in providers are enabled, your `.run.app` preview/production domains are in **Authorized domains**, `firestore.rules` is deployed, and test sign-up, Google login, and profile deletion against the live project.
4. **Upstream Tooling Advisories (`DEFERRED`):** Re-run `bun update` / `bun audit` when upstream `workbox-build` and `@eslint/config-array` / `@firebase/eslint-plugin-security-rules` release patched `glob` / `minimatch` versions.
5. **Multiplayer Ephemeral Storage (`DEFERRED`):** If persistent global cross-restart multiplayer leaderboards are desired later, provision an external database or backend admin credentials via an approved architecture change.

---

## 11. Final List of Files Changed & Why

- `vite.config.ts` — Replaced `__dirname` with `import.meta.dirname` (eliminating Vite 8 native loader warning), added `devOptions.suppressWarnings: true` (suppressing false dev `dev-dist` glob warnings), split chunks via `build.rolldownOptions.output.codeSplitting.groups` (eliminating `> 500 kB` chunk warnings), and stripped `*.txt` from `dist/assets/aistudio/` in `closeBundle` while keeping `1797783896181_adb0880c.png` and source `public/` files intact.
- `server.ts` — Added HTTP `404` route guard on `/assets/aistudio` for `.txt` files so internal workspace prompts are never served over HTTP in dev or prod.
- `src/firebase.ts` — Fixed `isUserVerifiedForAccess(user, serverCodeVerified = false)` to validate `user.emailVerified || serverCodeVerified` instead of returning `true` unconditionally.
- `src/App.tsx` — Passed `authEmailVerified || serverCodeVerified` explicitly to `isUserVerifiedForAccess` for the app's UI verification gate.
- `src/components/GameOverOverlay.tsx` — Added `overflow-y-auto` and `max-h-[92dvh]` scrolling so Revive, New Flight, and Menu buttons never clip on short landscape screens.
- `src/components/PauseOverlay.tsx` — Added `overflow-y-auto` and `max-h-[92dvh]` scrolling for short landscape screen accessibility.
- `src/components/AccountModal.tsx` — Enlarged the close button from `h-9 w-9` (`36px`) to `h-11 w-11` (`44px`) for Android touch-target compliance.
- `server/multiplayer.test.ts` — Added server-restart assertion confirming fresh `MultiplayerServer` instances reset `activeRooms`, `onlineCount`, and `in-memory` leaderboard state cleanly.
- `walkthrough.md` — Updated with full Phase 1–9 audit evidence, security PoCs, dependency audit table, live service status, Android checklist, and remaining manual actions.
