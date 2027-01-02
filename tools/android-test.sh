#!/usr/bin/env bash
# Runs inside the emulator step of .github/workflows/android.yml
set -eux
APP=app.hypertrophy12.gym; TEST=app.h12.healthsync.test
mkdir -p shots
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb install -r "$(find . -path '*androidTest*' -name '*.apk' | head -1)"
for p in STEPS DISTANCE ACTIVE_CALORIES_BURNED HEART_RATE RESTING_HEART_RATE HEART_RATE_VARIABILITY SLEEP; do for x in READ WRITE; do adb shell pm grant $TEST android.permission.health.${x}_$p; done; done
adb shell pm grant $TEST android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND || true
# 1. the health code against the real Health Connect
adb shell am instrument -w $TEST/androidx.test.runner.AndroidJUnitRunner | tee shots/test.txt
adb logcat -d | grep H12TEST || true
grep -q "^OK (" shots/test.txt
# 2. the app opens, and shows those readings after access is given
adb logcat -c
adb shell am start -W -n $APP/.MainActivity; sleep 15; adb exec-out screencap -p > shots/1-first-open.png
for p in STEPS DISTANCE ACTIVE_CALORIES_BURNED TOTAL_CALORIES_BURNED BASAL_METABOLIC_RATE HEART_RATE RESTING_HEART_RATE HEART_RATE_VARIABILITY SLEEP; do adb shell pm grant $APP android.permission.health.READ_$p; done
adb shell pm grant $APP android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND || true
timeout 300 node tools/android-drive.mjs || { adb exec-out screencap -p > shots/stuck.png; adb logcat -d | grep -E "AndroidRuntime|Capacitor|chromium|H12" | tail -60; exit 1; }
adb logcat -d > shots/log.txt
! grep -E "FATAL EXCEPTION" shots/log.txt
adb shell dumpsys jobscheduler | grep -A12 "$APP" > shots/jobs.txt || true
grep -q "$APP" shots/jobs.txt
