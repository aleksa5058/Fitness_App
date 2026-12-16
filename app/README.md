# Fitness Tracker for Android

Double-click **Start Fitness Tracker.cmd** in the repository root on the configured Windows PC.
It opens Fitness_API_37 if needed and starts the installed app. The bundled x86_64
preview runs without Metro or internet. The launcher does not rebuild changed code.

Try Today → Settings to change daily targets, Nutrition → Food library to search
26 bundled foods, and Calendar to select dates. The five tabs show empty states
until logging arrives. The add menu links to sections. See the
[implementation plan](../Docs/IMPLEMENTATION_PLAN.md) for future workflows.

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
    node --test tests/foundation.mjs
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

SQLite stores targets, program and food definitions in app-private fitness.db.
Version 1 seeds assets/foods.json once. The catalog is copied from the Docs
starter file. Use migrations for later updates. Uninstalling removes local data.
