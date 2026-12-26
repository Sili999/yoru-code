#!/bin/bash
# Builds the Yoru Code APK for arm64 phones in Docker. Run from the repository root in Git Bash:
#   MSYS_NO_PATHCONV=1 docker run --rm -v yoru-apk:/arbeit -v "$(pwd -W)/apps/mobile/yoru:/skript:ro" \
#     -v "$(pwd -W)/release:/aus" reactnativecommunity/react-native-android:latest bash /skript/apk.sh
# It builds the pushed branch "yoru" (or $ZWEIG); the volume keeps downloads for the next build.
ZWEIG="${ZWEIG:-yoru}"
set -eo pipefail
export CI=1 APP_VARIANT=production T3CODE_MOBILE_UPDATES_ENABLED=0 EXPO_NO_GIT_STATUS=1 EXPO_NO_TELEMETRY=1
export GRADLE_USER_HOME=/arbeit/gradle npm_config_store_dir=/arbeit/pnpm-store NODE_OPTIONS=--max-old-space-size=4096
git config --global --add safe.directory '*'
cd /arbeit
N=26.15.1; if [ "$(node/bin/node -v 2>/dev/null)" != "v$N" ]; then rm -rf node; mkdir -p node; curl -fsSL https://nodejs.org/dist/v$N/node-v$N-linux-x64.tar.gz | tar xz -C node --strip-components=1; fi
export PATH=/arbeit/node/bin:$PATH; node -v
[ -f repo/package.json ] || { rm -rf repo; git clone -q --depth 1 -b "$ZWEIG" https://github.com/Sili999/yoru-code repo; }
cd repo
git fetch -q --depth 1 origin "$ZWEIG"
git checkout -q --force --detach FETCH_HEAD
git log --oneline -1
V=$(node -p "require('./package.json').packageManager.split('@')[1].split('+')[0]"); [ "$(pnpm -v 2>/dev/null)" = "$V" ] || npm i -g --silent "pnpm@$V"; pnpm -v
echo "== pnpm $(date +%T)"
pnpm install --frozen-lockfile --filter '@t3tools/mobile...' --filter '@t3tools/monorepo' > /aus/pnpm.log 2>&1 || { tail -30 /aus/pnpm.log; exit 1; }
cd apps/mobile
echo "== prebuild $(date +%T)"
npx expo prebuild --clean --platform android --no-install > /aus/prebuild.log 2>&1 || { tail -40 /aus/prebuild.log; exit 1; }
cd android
echo "== gradle $(date +%T)"
./gradlew :app:assembleRelease -x lintVitalAnalyzeRelease -x lintVitalRelease \
  -PreactNativeArchitectures=arm64-v8a --max-workers=6 > /aus/gradle.log 2>&1 || { grep -nE "FAILURE|What went wrong|error:" -A12 /aus/gradle.log | head -60; exit 1; }
echo "== fertig $(date +%T)"
cp app/build/outputs/apk/release/*.apk /aus/
ls -la /aus/*.apk
