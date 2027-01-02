# Hypertrophy 12

Plain HTML/JS gym, food and recovery app. No framework or build step. `main` is the live website (GitHub Pages), so nothing goes straight to `main`.

## How to make a change
1. Start from the newest `main` (the monthly recipe update commits there too). Work on a new `dev/...` branch.
2. Edit only the files the change needs. Don't rewrite or reformat the rest.
3. If `index.html` or any file in the `CORE` list of `sw.js` changes, change `VERSION` in `sw.js`. Add new app files to `CORE` and to the file list in `native-build.mjs`.
4. Run `node tools/check.mjs origin/main`, then open the app in a phone-sized browser: every tab, the changed screen, an update from the current live version with data saved in it, and offline.
5. Commit with a clear message, push, and open a pull request that says in plain words what changed and what was tested.
6. Merge only after the owner approves that pull request. Then confirm the Pages deployment finished for the merged commit before saying it's live.

To undo a release, revert it in a new pull request and give `sw.js` a new `VERSION`. Never force-push `main`.

## Must not break
- Saved data on people's phones: `h8-v1` (workouts, food, body, program), `h8-ui`, `h8-timer`, `h12-health`, `h12-cloud`. Also the IndexedDB database `h12-photos` (progress photos), which must never be uploaded, synced or added to backups. Never rename or clear these keys. If a format must change, read the old one and convert it.
- All existing features, designs and settings, unless the owner asks for their removal.
- iPhone Safari, Android Chrome, offline use and Add to Home Screen.
- Calorie targets and the training program never change without the user's approval.

## Privacy
- This repository is public. No keys, tokens, backups, health exports or other personal data in any file.
- The app is shared with friends, so nothing may be pre-filled with the owner's details.
- No paid services or subscriptions without the owner's approval.
