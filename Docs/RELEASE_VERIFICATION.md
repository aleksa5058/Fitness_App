# Fitness Tracker 1.0.0 release verification

The v1.0 candidate is ready for Galaxy A35 testing. The signed `Fitness-Tracker-1.0.0-2.apk` and verification reports are in the local `release` folder.

| Build property | Verified value |
|---|---|
| App ID | `com.aleksa5058.fitnesstracker` |
| Version | `1.0.0`, version code `2` |
| Android SDK | Minimum 24, target 36, compile 37 |
| Architectures | `arm64-v8a`, `x86_64` |
| Built source | `f99f496` |
| APK SHA-256 | `cb69727cf1e1a97e7c2718a6ed85273c53e331460e94d1f595805a1e079bc6de` |
| Signing certificate SHA-256 | `25e4f0ef3d29c7947cdaac5b9f65b17b68029fda4e399080d4bfcc3bd0e12a76` |

## Build and emulator results

- Built from a clean checkout with `npm ci` and regenerated Android sources. `apksigner` verified the v2 and v3 signatures. The APK and all 52 bundled native libraries passed the 16 KB alignment checks. [Android page-size verification](https://developer.android.com/guide/practices/page-sizes)
- Installed the signed baseline on an isolated Android 17 emulator in airplane mode. An in-place upgrade to version code 2 retained the nutrition logs, imported food catalog and daily target after a cold restart. Stats showed the same activity-adjusted total after the upgrade.
- The release imported a backup with a UTF-8 character split across read chunks. It rejected a food catalog over 1 MiB and imported a valid catalog while skipping the duplicate ID. The M5 emulator tests separately verified the export ZIP and complete transactional round-trip.
- With notification permission granted, the final build queued both restored reminders and posted a local calorie alert in airplane mode. Actual scheduled delivery and battery behavior on the Galaxy A35 are pending.

## Dependency, permission and storage review

- Expo 58.1.4 and Expo Router 58.1.1 passed all 20 Expo Doctor checks. A scoped override updates Expo’s fingerprinting dependency to minimatch 11.0.13. Fingerprint generation worked and the npm audit reported zero known vulnerabilities for the locked packages on the verification date. [Minimatch advisories](https://github.com/advisories/GHSA-g3hv-75wg-m249) and [escape handling advisory](https://github.com/advisories/GHSA-c859-jr93-m5j4)
- The signed manifest requests notification and reboot permissions, plus an AndroidX internal receiver permission. Android internet permission, broad storage permissions and Firebase push entry points are absent from the signed build. A short emulator sample with Wi-Fi available recorded no network bytes for the app UID.
- SQLite stays in app-private storage. The manifest sets `allowBackup=false` and supplies exclusion rules for Android cloud backup and device transfer. Samsung’s physical-device behavior is pending verification. App-generated backup and export files are unencrypted. [Android backup rules](https://developer.android.com/identity/data/autobackup)
- The signing key and its Windows DPAPI-protected passphrase are stored outside Git. Reuse the release key for updates. [Build and recovery instructions](../app/README.md)

## Pending on the Galaxy A35

Run the [Galaxy A35 acceptance checklist](GALAXY_A35_ACCEPTANCE.md) with synthetic records. The emulator exercised the APK’s x86-64 code. ARM64 packaging was verified statically and native phone execution is part of acceptance.
