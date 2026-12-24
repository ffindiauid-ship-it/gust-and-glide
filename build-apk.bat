@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo === Gust ^& Glide - Debug APK Builder ===

where node >nul 2>nul
if errorlevel 1 (
  echo Error: Node.js 22+ is required. Install it from https://nodejs.org/
  pause
  exit /b 1
)

where java >nul 2>nul
if errorlevel 1 (
  echo Error: Java JDK 21 is required to build the APK.
  echo Tip: Or push to GitHub and run the "Build Android Debug APK" workflow in the Actions tab.
  pause
  exit /b 1
)

echo [1/4] Installing dependencies...
if exist package-lock.json (
  call npm ci --no-audit --no-fund
) else (
  call npm install --no-audit --no-fund
)
if errorlevel 1 goto :fail

echo [2/4] Building web game bundle...
call npm run lint
if errorlevel 1 goto :fail
call npm run build
if errorlevel 1 goto :fail

echo [3/4] Syncing Capacitor Android project...
if not exist android (
  call npx cap add android
  if errorlevel 1 goto :fail
)
call npx cap sync android
if errorlevel 1 goto :fail

echo [4/4] Building Debug APK with Gradle...
pushd android
call gradlew.bat assembleDebug --no-daemon
set GRADLE_EXIT=%ERRORLEVEL%
popd
if not "%GRADLE_EXIT%"=="0" goto :fail

if exist "android\app\build\outputs\apk\debug\app-debug.apk" (
  copy /Y "android\app\build\outputs\apk\debug\app-debug.apk" "Gust-And-Glide-debug.apk" >nul
  echo.
  echo Done! Your installable APK is ready: Gust-And-Glide-debug.apk
  pause
  exit /b 0
)

echo Error: Expected APK not found.
:fail
echo Build failed. Check the messages above.
pause
exit /b 1
