# Building the iPhone and Android apps

The website needs none of this. Both apps are made from the same website files, so update those first, then rebuild.

**Status:** the Android app is built and tested on an Android 15 emulator for every pull request (`.github/workflows/android.yml`). The test puts made-up readings in Health Connect, taps through Android's permission screens and checks the readings arrive by themselves. The iPhone code has not been compiled yet: run **Actions → iPhone code check** first.

## Android (no computer needed)

People install it from the website: a new visitor is asked which phone they use, and **Progress → Health** also has the button. It downloads `Hypertrophy-12.apk` from this repository's newest release.

Needs Android 8 or newer. On Android 13 and older, install **Health Connect** from the Play Store first. Garmin, Samsung Health, Fitbit and similar apps must be set to share with Health Connect. Garmin needs Android 14.

**Publishing:** every merge to `main` builds, signs and publishes a new version by itself. The installed app shows **A new version is ready**, and installing over the top keeps its data.

**Signing key, set up once:** Android only updates an app signed with the same key. Add two repository secrets under **Settings → Secrets and variables → Actions**: `ANDROID_KEYSTORE` (the key file as base64 text) and `ANDROID_KEY_PASSWORD`. Without them nothing is published. Keep a private copy of both. If they are lost, everyone has to uninstall, which erases the app's log. Never put them in this repository.

To build on a computer: install Node 24+ and Android Studio, then run `npm run android` and `npx cap open android`.

## iPhone (needs a Mac)

1. Install Xcode 27 and Node 24+, and download this repository.
2. In Terminal, in this folder: `npm run ios`, then `npx cap open ios`.
3. In Xcode, select **App → Signing & Capabilities** and choose your team. If the bundle ID is taken, run `APP_ID=your.own.id npm run ios` instead.
4. Plug in the iPhone, choose it at the top, and press **Run**.
5. In the app: **Progress → Recovery → Connect Apple Health**, then **Turn On All**.

A free Apple Account works for your own phone, but each install stops after 7 days until you press Run again. The paid Apple Developer Program (US$99 a year) removes that limit and lets you share through TestFlight. If Xcode refuses the HealthKit background option on a free account, untick **Background Delivery**. Syncing on open still works.

No Mac? **Actions → iPhone code check** proves the iPhone code compiles, but can't install it.

## What each phone supports

| Reading | iPhone (HealthKit) | Android (Health Connect) | Read by |
|---|---|---|---|
| Steps, distance, active energy | Yes | Yes | H12 extension, merged daily totals |
| Resting energy | Yes | Only if an app saves it, otherwise estimated | H12 extension |
| Sleep and stages | Yes | Yes | Capgo, H12 extension on Android |
| Resting heart rate | Yes | Yes. If no app saves it, estimated from heart rate | Capgo, H12 extension on Android |
| HRV | SDNN | RMSSD (numbers differ from iPhone) | Capgo, H12 extension on Android |
| Workouts, weight, body fat, VO2 max | Read, not used | Not asked for | Capgo |
| Background sync | When iOS allows, up to hourly | About every 15 minutes, on supported versions | H12 extension |
| First sync reaches back | 400 days | 30 days, or more if you allow history | |

`@capgo/capacitor-health` 9 rejects daily totals for resting energy, has no background sync, and cuts Android days into fixed 24-hour blocks. `native-ios.swift` and `native-android.kt` cover those gaps.

On iPhone, background sync saves energy, steps and distance, and the rest updates when the app opens. On Android it saves everything the app uses, and the app also looks every minute while it is on screen.

## Files

- `energy.js` sums: resting and active energy, projection, TDEE, targets, advice
- `recovery.js` Recovery screen and calorie balance card
- `native-health.js` connects the installed apps to the phone's health data. Does nothing on the website
- `native-build.mjs`, `package.json`, `capacitor.config.json`, `native-icon.png` build the apps
