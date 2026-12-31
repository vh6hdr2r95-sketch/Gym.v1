# Building the iPhone and Android apps

The website needs none of this. Both apps are made from the same website files, so update those first, then rebuild.

**Status:** the website and shared screens were tested in a phone-sized browser, with simulated HealthKit and Health Connect data. The Swift and Kotlin code has not yet been compiled or run on a real phone. Run the builds below first, and send any red error text to Claude.

## Android (no computer needed)

1. In GitHub, add the file `.github/workflows/build-apps.yml` and paste in the contents of `build-apps.yml`.
2. Open **Actions → Build apps → Run workflow**, and choose **android**.
3. When it finishes, open the run and download **Hypertrophy-12-Android**. Unzip it to get `app-debug.apk`.
4. Open the APK on the Android phone and allow the install.
5. In the app: **Progress → Recovery → Connect Health Connect**, then **Allow all**.

Needs Android 8 or newer. On Android 13 and older, first install **Health Connect** from the Play Store. Samsung Health, Fitbit and similar apps must be set to share with Health Connect.

**Updating:** run the workflow again and install over the top. GitHub deletes the signing key if no build runs for about a week. A new key means uninstalling first, which erases the app's log, so always use **Progress → Training → Download backup** before updating.

To build on a computer: install Node 24+ and Android Studio, then run `npm run android` and `npx cap open android`.

## iPhone (needs a Mac)

1. Install Xcode 27 and Node 24+, and download this repository.
2. In Terminal, in this folder: `npm run ios`, then `npx cap open ios`.
3. In Xcode, select **App → Signing & Capabilities** and choose your team. If the bundle ID is taken, run `APP_ID=your.own.id npm run ios` instead.
4. Plug in the iPhone, choose it at the top, and press **Run**.
5. In the app: **Progress → Recovery → Connect Apple Health**, then **Turn On All**.

A free Apple Account works for your own phone, but each install stops after 7 days until you press Run again. The paid Apple Developer Program (US$99 a year) removes that limit and lets you share through TestFlight. If Xcode refuses the HealthKit background option on a free account, untick **Background Delivery**. Syncing on open still works.

No Mac? **Actions → Build apps → ios-check** proves the iPhone code compiles, but can't install it.

## What each phone supports

| Reading | iPhone (HealthKit) | Android (Health Connect) | Read by |
|---|---|---|---|
| Steps, distance, active energy | Yes | Yes | H12 extension, merged daily totals |
| Resting energy | Yes | Only if an app saves it, otherwise estimated | H12 extension |
| Sleep and stages | Yes | Yes | Capgo |
| Resting heart rate | Yes | Yes | Capgo |
| HRV | SDNN | RMSSD (numbers differ from iPhone) | Capgo |
| Workouts, weight, body fat, VO2 max | Yes | Yes | Capgo |
| Background sync | When iOS allows, up to hourly | About hourly, on supported versions | H12 extension |
| First sync reaches back | 400 days | 30 days, or more if you allow history | |

`@capgo/capacitor-health` 9 rejects daily totals for resting energy, has no background sync, and cuts Android days into fixed 24-hour blocks. `native-ios.swift` and `native-android.kt` cover those gaps.

Background sync saves energy, steps and distance. Sleep, heart readings and workouts update when the app opens.

## Files

- `energy.js` sums: resting and active energy, projection, TDEE, targets, advice
- `recovery.js` Recovery screen and calorie balance card
- `native-health.js` connects the installed apps to the phone's health data. Does nothing on the website
- `native-build.mjs`, `package.json`, `capacitor.config.json`, `native-icon.png` build the apps
