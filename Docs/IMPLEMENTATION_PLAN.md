# Fitness Tracker v1.0 implementation plan

[Approved specification](fitness_tracker_spec_v1_0_1.md) governs scope and acceptance.
Use the [HTML preview](fitness_tracker_forms_preview.html) for appearance and the
[starter catalog](fitness_tracker_food_library_starter.json) for seeding and import tests.

**Current milestone — 0.0.5 test build after M6.** Initial Galaxy A35 functionality
is confirmed. The full physical-device checklist remains open.
See [release verification](RELEASE_VERIFICATION.md) and the
[Galaxy A35 checklist](GALAXY_A35_ACCEPTANCE.md).

## 0.0.5 — Galaxy A35 feedback

- Reusable recipes from the food library, with editable ingredient amounts and
  servings both in the recipe and when logging a meal.
- Hydration in mL with quick amounts, journal edits, daily and weekly totals,
  and CSV and backup support.
- Standalone Walking, Running, and Incline Walking presets, plus standalone
  logging of exercises from the library.
- Schema 7 migrates previous local records and accepts schema 6 JSON backups.
  Android build number 3 allows an in-place update of the previous signed APK.

## M0 — Establish a reproducible local build

- [x] Initialize main and publish the four source documents (82a079f).
- [x] Inspect Windows on 2026-12-16. Git 2.50.0 works. Node, npm, Java, javac,
  adb and emulator were absent from PATH. No standard SDK installation was found.
  The .NET Android manifest alone provides no working Android toolchain.
- [x] Install [Node.js 24 LTS with npm](https://nodejs.org/en/download) and
  [OpenJDK 17](https://learn.microsoft.com/en-us/java/openjdk/download).
  Set JAVA_HOME to the JDK directory and add its bin directory to PATH.
- [x] Install [Android Studio](https://developer.android.com/studio). In SDK Manager
  select Android SDK Platform 37, Platform-Tools (adb), Command-line Tools and
  Build-Tools. Accept SDK licenses. Match Build-Tools, NDK and CMake revisions
  to the generated project where required. Set ANDROID_HOME to the SDK location
  (normally %LOCALAPPDATA%\Android\Sdk) and add its platform-tools to PATH.
- [x] Verify the development shell. Check node -v, npm.cmd -v, java -version, javac -version
  and adb version. Use Fitness_API_37 for development and check
  adb devices -l. Reserve the A35 for standalone APK testing. An emulator
  with Android 17 x86_64 is installed.
- [x] Scaffold a minimal TypeScript app under app/ using the stable Expo template.
  Verify package versions against the matrix below before adding features.
  Run npx.cmd expo install --check, npx.cmd expo-doctor and
  the local Gradle wrapper, then install with adb and verify the first launch.
  Use the generated Gradle wrapper. No global Gradle or Expo CLI required.

### Version decisions

Proposed baseline from the [Expo SDK matrix](https://docs.expo.dev/versions/latest/)
and [Windows setup guide](https://docs.expo.dev/workflow/android-studio-emulator/).
Expo SDK 58 pairs React Native 0.88 with React 19.3.0, requires Node 22.13.x
or newer, compiles against API 37 and targets API 36. Verify the stable npm
release and generated Gradle settings at scaffold time. Document any divergence.
Device OS and target SDK are separate. Verify the phone's actual OS during QA.

Use npm and commit package-lock.json. Install Expo Router, expo-sqlite,
expo-notifications, expo-document-picker, expo-file-system and expo-sharing
with Expo's version resolver as needed. Select compatible TypeScript, jest-expo,
React Native Testing Library, chart and ZIP packages after checking native support,
licenses and maintenance. Record exact resolved versions, Java, Node, SDK tools
and wrapper versions in README at first successful build. Build setup needs
downloads. The installed standalone APK must work without Metro or internet.

## Architecture and storage

Keep Docs/ beside app/. Use Expo prebuild with reproducible app configuration
and config plugins. Keep native customizations reproducible after regeneration.

| Proposed path under app/ | Responsibility |
| --- | --- |
| src/app/ | Router layouts, five tabs, forms, calendar and settings |
| src/ui/ | Graphite/mint tokens, accessible controls and form errors |
| src/features/ | Nutrition, training, planning, stats and settings workflows |
| src/domain/ | Pure validation, units, local dates, totals and Quest rules |
| src/db/ | Migration runner, SQL migrations, repositories and transactions |
| src/services/ | Document picker, import, export, restore and local reminders |
| assets/ and tests/ | Bundled catalog, fixtures, automated tests and QA notes |

Screens call feature services. Repositories own parameterized SQL. Refresh affected
queries after commits. Derive reports from saved actuals. Keep notifications and
file sharing outside database transactions and handle failures separately.

- Use one private SQLite database, stable IDs, foreign keys and ordered migrations
  tracked by user_version. Enable foreign keys on every connection. Apply each
  migration and its version change atomically. Reject unsupported newer databases.
  Test fresh install, upgrade with existing data, rollback and repeated launch.
- Start with settings, a single program and food definitions. Seed once inside
  a migration. Add tables with their feature. Index local dates and join keys.
- Food logs snapshot nutrients and names. Supplement logs optionally reference
  one food log. Exercise definitions own enabled metrics. Ordered template items
  store targets. Planned sessions are separate from completed sessions, performed
  exercises, sets and standalone logs. Snapshot historical names, relevant tags,
  metrics and values. Archive referenced definitions to preserve history.
- Add weekly quests, measurements and notification state. Store UTC timestamps
  plus local calendar date and timezone context. Preserve manually chosen dates.
  Use canonical units, distinguish unknown from zero and round only for display.

## M1 — Foundation and navigation

- [x] Build Today, Nutrition, Workouts, Stats and Quests tabs, persistent add
  sheet, Today settings gear, calendar route, Android back behavior and empty states.
- [x] Implement database boot, migrations, catalog seed, unit and date utilities.
- [x] Verify restart persistence, no duplicate foods, migration failure recovery,
  Serbian midnight and daylight saving boundaries. Smoke-test a bundled APK
  in airplane mode with Metro stopped (scenario 1).

## M2 — Nutrition

- [x] Build food search, custom foods, one-off entries, editable targets,
  supplements, daily totals and Today summaries. Support edits, date changes
  and confirmed deletion. Keep whey dose-only or linked once.
- [x] Add Settings food JSON picker, size bound before parsing, schema validation,
  duplicate preview, explicit selection, transactional import and result report.
  Skip matching IDs by default. Flag matching names with different IDs.
- [x] Verify 200 g yields 330 kcal and 62 g protein for the reference food,
  edits update both dates, library changes preserve history, whey counts once
  and malformed imports leave data intact (2, 7, 11).

## M3 — Workouts and activities

- [x] Implement configurable exercises, ordered reusable Workouts, targets,
  session logging, skipped items, varying sets and standalone activities.
- [x] Preserve non-set metrics. Use session calorie override when supplied,
  otherwise sum known exercise estimates once. Leave missing estimates unknown.
- [x] Restart and verify 12 reps at 8, 8 and 10 kg across three sets, 312 kg
  volume, 5 km walking with blank calories and unchanged history after template
  edits (3, 4, 6). Recheck charts in M5.

## M4 — Planning, journal and reminders

- [x] Add schedules, rescheduling, skipping, journal edits and Monday–Sunday
  Weekly Quests. Count qualifying completed sessions once. Recompute after edits.
- [x] Add optional local reminders, permission handling, 60-minute default lead,
  cancellation on plan changes, weekly reminder and current-day calorie crossing
  alert (90% default, opt-in, at most once per local day).
- [x] Verify four plans yield 0/4, two completions yield 2/4 and deleting one
  yields 1/4. Test week boundaries, denied permissions, stale alerts, backdating
  and journal separation of plans and actuals (5, 8, 9, 13).

## M5 — Stats and recovery

- [x] Add optional measurements, range controls and charts for nutrition,
  strength, activity and Quests. Label food minus known exercise calories
  as activity-adjusted intake. Explain it is not a true caloric deficit.
- [x] Export all section 7 CSVs plus exercise_metrics.csv and manifest.json
  in one ZIP from Stats and Settings. Verify UTF-8, quoting, spreadsheet formula
  safety, units, inclusive ranges, blank values and totals against fixtures.
- [x] Keep full versioned JSON backup separate from catalog import. Validate
  size, schema, IDs and references, preview and confirm replacement. Restore
  atomically, reconcile reminders and clean private temporary files.
- [x] Parse a 30-day export independently. Round-trip a populated backup on a
  clean install. Inject invalid references and a mid-restore failure and verify
  unchanged data (10, 12). Recheck charts after edits and restores.

## M6 — Release verification

- [ ] Run all 15 scenarios on the A35 with synthetic data. Record APK version,
  OS, One UI, results and outstanding issues. Mark untested cases explicitly.
- [x] Audit dependencies, merged permissions, network traffic, storage, signing
  and OS backup policy. Disable automatic cloud backup for private records and
  document device transfer behavior. Warn before sharing unencrypted files.
- [x] Rebuild from clean checkout with npm.cmd ci, reproduce native generation
  and assemble a signed standalone APK locally. Protect signing keys outside Git.
  Verify installation, offline restart and upgrade without data loss.
- [x] Finish README with build, test, install, recovery, storage, privacy and
  limitations. Verify no account or remote service is required (14, 15).

## Working agreement and progress

Use short branches such as feat/m1-foundation from main. Keep commits focused
and use docs, feat, fix or test prefixes. Review diffs before merging. Exclude
local SDK paths, secrets, signing files, personal records and generated builds.
Run type checks, lint and relevant automated tests per change. Use real Android
SQLite for migration tests and a device for permissions and lifecycle checks.
Keep main buildable once the scaffold lands.

Use `0.x.x` for future test APKs. Reserve `1.0.0` for the first build the
owner explicitly approves for full release. Before building the next test
APK, set `expo.version` in `app/app.json` to the chosen `0.x.x` version and
increase `expo.android.versionCode` above the last distributed build. The
existing `Fitness-Tracker-1.0.0-2.apk` predates this convention and remains
the Galaxy A35 test candidate.

| Date | Milestone | Evidence | Next step |
| --- | --- | --- | --- |
| 2026-12-16 | M0 started | Initial docs pushed, Windows tools inspected | Install and verify toolchain |
| 2026-12-16 | M0 build verified | Gradle debug build, API 37 cold launch and SQLite integrity check passed with local network access denied | M1 migrations, seed and navigation |
| 2026-12-16 | M1 verified | Bundled x86_64 build, offline launch, tabs, calendar, settings restart, 26 foods, SQLite rollback, date tests, lint and TypeScript passed | M2 food logs, supplements and imports |
| 2026-12-16 | M2 verified | API 37 upgrade, food save, restart, delete, custom food, linked whey and file import passed. Automated tests cover date edits, snapshots, malformed data and rollback. | M3 exercises and sessions |
| 2026-12-16 | M3 verified | API 37 restart retained 12 reps at 8, 8 and 10 kg (312 kg volume) after template edit. Walk retained 5 km without kcal. Override, deletion and quick-add passed. 11 checks passed. | M4 planning and Weekly Quests. Recheck charts in M5. |
| 2026-12-16 | M4 verified | API 37 upgrade, Quest progress, plan reschedule/skip/complete and alarm cancellation, denied permissions, Sunday reminder and once-daily calorie alerts verified. 14 checks passed. | M5 statistics and recovery |
| 2026-12-16 | M5 verified | API 37 offline clean-install restore, invalid link rejection, complete 15-table JSON round-trip, chart edits and restore, reminder reconciliation, and independently parsed 30-day ZIP. 22 checks passed including simulated mid-restore rollback. | M6 release audit and A35 APK |
| 2026-12-17 | M6 APK verified | Signed ARM64 and x86-64 APK, 16 KB alignment, Android 17 offline install and in-place upgrade, bounded imports, local alarm and alert checks, and no app bytes in the emulator network sample. | Run the 15 Galaxy A35 acceptance scenarios |

Android Studio 2026.2.3.6 registered in Windows. Installer exit 1223, bundled Java and startup libraries verified, GUI first launch untested. Development runs via CLI.

Before M5, user-requested workflow updates added editable set duplication and
copying from the previous Workout, day-month-year input and display, named
Workout requirements in Quests, and a direct Walking entry. The schema 5
upgrade and all 18 automated checks passed. Recent and frequent shortcuts stay in v1.1. See specification section 12 for the rest.
