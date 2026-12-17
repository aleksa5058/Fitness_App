# Fitness Tracker for Android

Double-click **Start Fitness Tracker.cmd** in the repository root on the configured Windows PC.
It opens Fitness_API_37 if needed and starts the installed app. The bundled x86_64
preview runs without Metro or internet. The launcher does not rebuild changed code.

## Nutrition

Use **Nutrition** to choose a day, then add a food or supplement. The global
plus menu starts a new entry for today. Calendar also supports dated entries.
Enter local dates as DD-MM-YYYY and times as HH:MM. Tap a journal record to
edit it or confirm deletion. Choose daily reference targets in Today → Settings.

- Search by food or brand, use a one-off entry, or create a custom food under
  Food library. Enter nutrition for the chosen reference amount. Servings use
  one serving as the basis. Quantity changes scale nutrients before manual
  adjustments. Changes to the catalog preserve previously logged values.
- In Recipes, combine foods from the library and set the number of servings the
  batch makes. Log recipe lets you change the serving count, ingredient amounts,
  and ingredients for that meal. The journal saves the meal as one nutrition
  entry and keeps the ingredient amounts used at the time.
- Use Log drink in Today or Nutrition to record hydration in mL. Use a quick
  amount or enter your own. Calendar supports logging on a past date, and
  Stats shows daily or weekly hydration totals.
- Creatine and whey default to dose only. For whey, link a food on the same
  day or add a gram-based food with the dose. Only food logs contribute to
  totals. Edit linked nutrition separately from the dose. Unlink before moving
  a linked food to another day. Deleting the supplement retains the food.
- Use Settings → Import JSON for the [v1 catalog](../Docs/fitness_tracker_food_library_starter.json).
  The Android picker copies the selection to cache before validation. Limit
  files to 1 MiB and 2,000 rows. The preview skips invalid rows and duplicate
  IDs. Matching names default to skip or can be imported separately. Only
  confirmed valid rows are written, in one transaction. No backup restore here.

## Workouts and activities

Start in Workouts → Exercise library → New exercise. Pick a preset, adjust
the fields, and optionally set targets. Enable Sets and Reps or Load for
individual rows. Rep targets accept ranges such as 8–12. Choose Cardio
for walking and keep Estimated kcal enabled to enter a manual estimate.

- Build Workout groups exercises in order. Adjust targets here without
  changing the library defaults. Start Workout opens blank actuals. Use
  Skip for omitted exercises. Empty set rows are ignored. Volume sums
  reps × kg for rows with both values, with no multiplier for unilateral work.
  Use the copy icon to duplicate a set. Copy sets from last Workout fills
  matching exercises with no sets entered yet. Copied sets stay editable.
- Use Log activity in Today, Workouts, or the plus menu to record Walking,
  Running, Incline Walking, or any exercise in your library on its own. Incline
  Walking accepts incline as a percentage. Choose a date in Calendar for
  historical logging. Tap a completed record in History, Today or Calendar to
  edit or delete it.
- The session estimate overrides individual estimates. If omitted, known
  estimates are summed once. Unreported calories stay unknown.
- Schema 3 stores ordered Workout items and completed records separately.
  Each record snapshots exercise details, targets, sets and actual metrics.
  Removing a Workout leaves completed records intact. Remove exercises from
  reusable Workouts before deleting their definitions.

## Planning, Weekly Quests and reminders

Use **Calendar → Schedule Workout** to choose a template, date, time and
reminder lead. Plans sit above the journal. Tap a plan to reschedule, skip,
delete or log its completed session. Deleting the linked session reopens
the plan. Deleting a template removes its plans and retains its training history.

In **Quests**, set a Workout count, standalone activity count, distance or
duration target. Filter by exercise category, tag or Workout as applicable.
A Workout counts once even when multiple performed exercises match.
Choose Specific Workouts to set a separate weekly count for each named Workout.
Extra sessions of one Workout do not fill another Workout’s target.
Distance and duration sum the matching performed metrics. Weeks run Monday
through Sunday in device-local time. Progress is recalculated from saved history.

**Settings → Reminders** enables each notification separately. Android may
delay delivery. A plan needs a reminder time that is still in the future.
The Sunday review defaults to 19:00. The calorie check-in defaults to 90%
of the daily reference, uses today's food saves and alerts once per local day.
Schema 4 adds plans, Quest rules, reminder preferences and daily alert history.
Schema 5 preserves existing Quest goals and adds per-Workout requirements.

## Stats, exports and recovery

Use Stats to choose a recorded date range and view daily or weekly nutrition
and activity charts, strength progress, Quest progress or body measurements.
Use the plus menu, Stats or Calendar to record weight or circumference.
Tap a measurement in Stats or the journal to edit or delete it.

**Export Stats** in Stats and Settings creates a ZIP with UTF-8 CSV files
and a manifest. Pick a folder such as a subfolder of Documents, or use the
Android share sheet. Android restricts direct access to certain folder roots.
Custom boundaries are inclusive. The This week and Last 12 weeks presets end
today. Rollups include recorded dates, and unknown exercise estimates are blank.
Activity-adjusted intake subtracts known logged exercise calories from recorded food.
The ZIP also includes hydration entries and ingredient details for logged recipes.

**Export Backup** in Settings saves a complete JSON snapshot. **Restore Backup**
accepts a format 1 backup from schema 6 or 7, up to 32 MiB and 250,000 rows. Preview
the file before confirming replacement of local data. The app validates IDs,
values and references and applies replacement in one SQLite transaction.
Reminder preferences are restored and schedules are reconciled with Android.
Stats ZIPs and food catalog imports use their own formats.

Exports are unencrypted. Anyone with the file can read it. Files saved to a
chosen folder stay there until you remove them. Private copies created for the
share sheet are eligible for cleanup after 24 hours, on a later app launch or
export. See the [implementation plan](../Docs/IMPLEMENTATION_PLAN.md) for release progress.

## Local emulator build

Node 24.22.3, npm 11.19.1, Microsoft OpenJDK 17.0.21.1, Expo 58.1.4,
React Native 0.88.2, React 19.3.0 and Gradle 9.4.1. Android platform 37.0,
target 36, Build-Tools 37.0.0, Platform-Tools 37.0.3, NDK 27.1.12297006,
CMake 3.22.1. See package-lock.json for resolved versions.

Use PowerShell in app/ with JAVA_HOME, ANDROID_HOME and PATH set per M0.
With the Android 17 x86_64 AVD Fitness_API_37 running as the only emulator,
run the following. First build requires downloads. The Windows Gradle init
script shortens C++ paths for Ninja. It applies only to this invocation.

    npm.cmd ci
    npx.cmd tsc --noEmit
    npx.cmd expo lint
    npx.cmd expo install --check
    npx.cmd expo-doctor
    node --test tests/foundation.mjs tests/nutrition.mjs tests/training.mjs tests/planning.mjs tests/stats-recovery.mjs
    node tests/android-sqlite.mjs
    npx.cmd expo prebuild --platform android --no-install
    $env:NODE_ENV = 'production'
    Push-Location android
    .\gradlew.bat -I ../windows.gradle :app:assembleRelease -PreactNativeArchitectures=x86_64 --max-workers=4
    Pop-Location
    adb -e install -r android/app/build/outputs/apk/release/app-release.apk
    & '..\Start Fitness Tracker.cmd'

This emulator preview uses the debug key. The signed phone APK uses a local
release key and a higher build number. Android treats these signatures as
different app identities for updates. Export a full backup before moving data
from the emulator preview to a phone or replacing an older debug installation.

SQLite stores targets, program, foods, food logs and supplement logs in app-private fitness.db.
Version 1 seeds assets/foods.json once. Version 2 adds food and supplement history and import metadata. The catalog is copied from the Docs
starter file. Use migrations for later updates. Uninstalling removes local data.

## Signed APK for the Galaxy A35

The 0.0.5 test APK is saved locally as `release/Fitness-Tracker-0.0.5-3.apk`.
It uses the same app ID and signing key as the previous test APK, with Android
build number 3 for an in-place update.

From `app/` in a clean checkout, with the SDK and JDK environment listed above,
run the local build script.

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\build-android-release.ps1

The script installs locked dependencies, generates the native project, builds
a bundled APK, checks 16 KB ZIP alignment, and verifies the release signature.
The APK and its SHA-256 and signature reports land in the repository's local
`release/` folder. The default APK supports ARM64 and x86-64 so the same
signed file can be exercised on the emulator. Install steps and the fifteen
acceptance scenarios are in the [Galaxy A35 checklist](../Docs/GALAXY_A35_ACCEPTANCE.md).

Future updates must reuse the release signing key and retain the app ID
`com.aleksa5058.fitnesstracker`. Increase `expo.android.versionCode` for each
new build. The Windows build script reuses the PKCS#12 keystore under
`%LOCALAPPDATA%\FitnessTrackerSigning`. Its passphrase is stored beside it
in a DPAPI file accessible to the Windows account that created it. Keep the
keystore and a separately recoverable copy of its passphrase in secure storage
before moving the build to another Windows account or PC. The DPAPI file alone
is dependent on the originating Windows account. Both signing files stay
outside Git. See [Android signing guidance](https://developer.android.com/studio/publish/app-signing).

## Release storage and privacy

The signed release has no Android internet permission. Reminders are local
and optional. Imports read selected JSON files through Android’s document
picker with a byte limit. Stats and backup exports use the system folder
picker or share sheet and are readable by anyone with the file.

The SQLite database is in app-private storage. Android cloud backup and
device-transfer rules explicitly exclude app storage. Use the app’s full JSON
backup and restore to move data between installations. Clearing app storage
or uninstalling removes the local database. The Samsung transfer behavior
still needs a physical-device check. [Android backup behavior](https://developer.android.com/identity/data/autobackup)
