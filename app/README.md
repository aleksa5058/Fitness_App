# Fitness Tracker for Android

The M0 development build opens a private SQLite database and checks its
integrity. Screens and logging workflows are planned in
[the implementation plan](../Docs/IMPLEMENTATION_PLAN.md).

## Verified Windows environment

Node 24.22.3, npm 11.19.1, Microsoft OpenJDK 17.0.21.1, Expo 58.1.3,
React Native 0.88.2, React 19.3.0 and Gradle 9.4.1. Android platform 37.0,
target 36, Build-Tools 37.0.0, Platform-Tools 37.0.3, NDK 27.1.12297006,
CMake 3.22.1. See package-lock.json for resolved package versions.

Use a new PowerShell window with JAVA_HOME, ANDROID_HOME and PATH set as
described in the plan. Run from app/. The first build downloads dependencies.
Start the existing emulator from Device Manager or in a separate terminal
with the following command. Skip this if already running.

    emulator -avd Fitness_API_37

Then run the following in PowerShell.

    npm.cmd ci
    npx.cmd tsc --noEmit
    npx.cmd expo install --check
    npx.cmd expo-doctor
    npx.cmd expo prebuild --platform android --no-install
    $env:NODE_ENV = 'development'
    Push-Location android
    .\gradlew.bat :app:assembleDebug -PreactNativeArchitectures=x86_64 --max-workers=4
    Pop-Location
    adb -e install -r android/app/build/outputs/apk/debug/app-debug.apk
    adb -e reverse tcp:8081 tcp:8081
    npx.cmd expo start --localhost

In a second terminal run the following.

    adb -e shell am start -W -n com.aleksa5058.fitnesstracker/.MainActivity

Expect "Local storage ready" after the integrity check on fitness.db.
React Native debug tooling may request local network access on API 37.
Denying it worked over adb reverse. This x86_64 debug build needs Metro.
Reserve the phone for a standalone ARM64 APK. No release build has been tested.

Before release, review the merged manifest for network, overlay and legacy
storage permissions, validate backup exclusions and review npm advisories.
The initial audit flagged minimatch via @expo/fingerprint. Avoid forcing an
Expo downgrade. Keep signing keys and personal data outside this repository.
