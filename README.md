# Hypertrophy 12

A 12-week, 5-day gym log with a food diary that installs on your phone and works offline.

iPhone: open the GitHub Pages link in Safari, then tap Share → Add to Home Screen.
Android: open the link and choose **Android** to download the app, which syncs health data by itself. Or keep using the website: in Chrome tap ⋮ → Install app.

Your workouts, food and weigh-ins are saved on your phone only, never in this repository. Use Progress → Download backup to keep a copy.


## Smart Cookbook files
- `recipes.json` recipe database, `ingredients.json` nutrition per 100 g, `creators.json`, `sources.json` (add a website here)
- `meal-planner.js` macro engine, `cookbook.js` Planner and Cookbook screens
- `update-recipes.py` + `.github/workflows/update-recipes.yml` monthly update (Actions tab > Update recipes > Run workflow)

Recipes stay credited and linked to their creators. Only facts are stored (name, amounts, times, macros), never a creator's written method.

## Health & Recovery
- Progress > Recovery shows readiness, steps, sleep, heart readings, energy burned, calorie balance and history. Food has the same calorie balance card.
- On the website, readings are typed in by hand, or come from an iPhone Shortcut or export file. A website can't read HealthKit or Health Connect.
- The installed iPhone and Android apps sync by themselves. See `NATIVE-BUILD.md`.
- Every number is marked Measured, Imported, By hand or Estimated.

## Apple Health
- `health.js` reads the text from an iPhone Shortcut, or Apple's own Health export file, in Progress > Sleep / Steps / Health.
- The app never opens Shortcuts by itself. A back tap or automation uploads readings, and the app collects them when it opens and about every 20 seconds on Progress. Sync Health Data collects straight away without opening Shortcuts. Troubleshoot > Run shortcut now opens Shortcuts. Without automatic sync, Sync Health Data still runs the shortcut, then asks you to paste.
- Progress > Recovery > Connect Apple Health installs the ready-made shortcut, H12 Health Sync Access. Its link and name are at the top of Part 2 in `health.js`: change both if the shortcut is shared again.
- Health data stays in the phone's browser storage. It is never sent to this repository. It leaves the phone only if you set up automatic sync, which uses your own private GitHub repository and clears it after each sync (`cloud.js`). It is left out of backups unless you switch that on.
- **Never upload a backup file or a Health export here: this repository is public.**

## Wellness card, plans, trainer and photos
Adapted from Mat's Hypertrophy 8 app (github.com/matthewlam-oss/GYM).
- `plan.js` quiz, plan generator, Pilates and stretching player. A plan is saved as `meta.plan` and runs on the same 12 weeks, tiers and log. Changing plans sets the old run aside under `past`; runs with workouts are never deleted.
- The quiz asks for a split (UL/PPL, Full Body, Upper/Lower, PPL, Upper/Lower + Arms & Weak Points, or recommend one) and up to three priority muscles. A plan saves `split`, `prio`, `floor` (fewest reps in reserve, for newer lifters) and, for rotating plans, `rot` {n: lifting days a week, len: workouts in the rotation}: the weekdays hold places `r0`, `r1`… and the workouts rotate through them week by week. Full Body on 4 or more days is every other day: `rot.alt` is the weekdays someone can train, odd weeks use `meta.sched` and `n`, even weeks `meta.schedB` and `n2`, worked out from the start date by `altWeeks`.
- Sets and reps changed by the person are in `meta.sr`, from a chosen week on.
- `trainer.js` wellness card on Train, daily check-in, trainer and weekly review. Everything is worked out on the phone from the app's own log, recovery readings and `cookbook.js`. There is no AI service.
- `photos.js` progress photos on Body, kept only in the phone's IndexedDB (`h12-photos`) and left out of backups.
- Water: `day.wl` is the list of entries (minus numbers are subtractions), `day.w` the total, `day.wg` that day's goal.
