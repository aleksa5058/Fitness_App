# Fitness Tracker for Android

Double-click **Start Fitness Tracker.cmd** in the repository root on the configured Windows PC.
It opens Fitness_API_37 if needed and starts the installed app. The bundled x86_64
preview runs without Metro or internet. The launcher does not rebuild changed code.

## Nutrition

Use **Nutrition** to choose a day, then add a food or supplement. The global
plus menu starts a new entry for today. Calendar also supports dated entries.
Enter local dates as YYYY-MM-DD and times as HH:MM. Tap a journal record to
edit it or confirm deletion. Choose daily reference targets in Today → Settings.

- Search by food or brand, use a one-off entry, or create a custom food under
  Food library. Enter nutrition for the chosen reference amount. Servings use
  one serving as the basis. Quantity changes scale nutrients before manual
  adjustments. Changes to the catalog preserve previously logged values.
- Creatine and whey default to dose only. For whey, link a food on the same
  day or add a gram-based food with the dose. Only food logs contribute to
  totals. Edit linked nutrition separately from the dose. Unlink before moving
  a linked food to another day. Deleting the supplement retains the food.
- Use Settings → Import JSON for the [v1 catalog](../Docs/fitness_tracker_food_library_starter.json).
  The Android picker copies the selection to cache before validation. Limit
  files to 1 MiB and 2,000 rows. The preview skips invalid rows and duplicate
  IDs. Matching names default to skip or can be imported separately. Only
  confirmed valid rows are written, in one transaction. No backup restore here.

Workouts, stats and quests are still previews. See the
[implementation plan](../Docs/IMPLEMENTATION_PLAN.md).

## Local emulator build

Node 24.22.3, npm 11.19.1, Microsoft OpenJDK 17.0.21.1, Expo 58.1.3,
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
    node --test tests/foundation.mjs tests/nutrition.mjs
    node tests/android-sqlite.mjs
    npx.cmd expo prebuild --platform android --no-install
    $env:NODE_ENV = 'production'
    Push-Location android
    .\gradlew.bat -I ../windows.gradle :app:assembleRelease -PreactNativeArchitectures=x86_64 --max-workers=4
    Pop-Location
    adb -e install -r android/app/build/outputs/apk/release/app-release.apk
    & '..\Start Fitness Tracker.cmd'

This is an emulator preview signed with the local debug key. Reserve phone
testing for a separately signed ARM64 build. Before release review the merged
manifest, backup policy, network activity and remaining npm advisories.

SQLite stores targets, program, foods, food logs and supplement logs in app-private fitness.db.
Version 1 seeds assets/foods.json once. Version 2 adds food and supplement history and import metadata. The catalog is copied from the Docs
starter file. Use migrations for later updates. Uninstalling removes local data.

M2 compatibility note (2026-12-16) — Expo Doctor reported 19/20 checks. Expo 58.1.4 and Router 58.1.1 were recommended, but the required expo-modules-core 58.2.3 tarball returned HTTP 404. Keep the tested lockfile until a full upgrade can be verified.
