# Fitness Tracker session handoff · 2026-12-17

M3 is complete. Resume with **M4 — Planning, journal and reminders**.

## Open the project

- Open `D:\Projects\Fitness App` in VS Code. The root repository tracks both `app/` and `Docs/`. The former nested Git metadata was backed up at `D:\Projects\Fitness-App-Docs-0e6436e.git-backup`.
- The last verified app commit is [`7ac69c1`](https://github.com/aleksa5058/Fitness_App/commit/7ac69c1). It is on both `main` and `feat/m3-workouts`. Start M4 from the current `main` on `feat/m4-planning`.
- Double-click [Start Fitness Tracker.cmd](../Start%20Fitness%20Tracker.cmd) to start `Fitness_API_37` and open the APK installed there. The current emulator preview runs without Metro. Both PC keyboard input and the Android keyboard were verified.
- Use the [build instructions](../app/README.md) to rebuild and install the emulator preview after code changes. Keep the same application ID and signing key for in-place upgrades so existing data stays available.

## Where we left off

- **M0–M2:** Windows Android toolchain, five-tab UI, SQLite migration and seed, food and supplement logging, daily nutrition summaries and local JSON food import.
- **M3:** Configurable exercises, ordered reusable Workouts, per-set actuals, skips, standalone activities, historical edits and calorie estimates. Today and Calendar display completed records. Database schema is version 3.
- The API 37 emulator retained three sets of 12 reps at 8, 8 and 10 kg after a restart and a template change. Volume stayed at 312 kg. A 5 km walk kept calories unreported. A 175 kcal Workout estimate appeared on Today as a partial total alongside the unreported walk. Temporary records were removed. All 11 automated checks, TypeScript and lint passed.
- Sessions save on completion. Unfinished drafts are lost if the form closes. The installed APK is the x86-64 emulator preview. Phone testing comes with a standalone ARM64 APK.

## Resume with M4

1. Read the [implementation plan](IMPLEMENTATION_PLAN.md#m4--planning-journal-and-reminders) and the [approved specification](fitness_tracker_spec_v1_0_1.md) sections 4.3, 4.5 and 9.
2. Add the next SQLite migration and wire up planned Workouts. Support scheduling, rescheduling and skipping, and show planned and completed records separately in Calendar. Keep existing food and training history through the upgrade.
3. Add Monday–Sunday Weekly Quests using device-local dates. Count qualifying completed records once and recompute after edits or deletions. Test that four planned sessions show 0/4, two completions show 2/4, and deleting one returns progress to 1/4.
4. Add optional local reminders. Default the Workout reminder to 60 minutes before the plan. Reconcile reminders after schedule changes or completion. Include the optional weekly reminder and an opt-in calorie threshold alert that defaults to 90%, fires at most once per local day and ignores historical edits.
5. Test on the emulator with synthetic records. Cover week boundaries, backdating, permission denial, stale reminders and Calendar separation before checking off M4.

Useful entry points are [database.ts](../app/src/database.ts), [training.ts](../app/src/training.ts), [calendar.tsx](../app/src/app/calendar.tsx), [session.tsx](../app/src/app/session.tsx) and [settings.tsx](../app/src/app/settings.tsx).

## Notes for tomorrow

- Use the tested dependency lockfile. Expo Doctor reported 19/20 checks because newer Expo and Router patches were recommended. The attempted Expo upgrade failed when npm returned HTTP 404 for `expo-modules-core@58.2.3`. Retry the upgrade separately when that dependency is available.
- Charts, exports and backup/restore are M5. Remaining device and release work is M6. Icon and branding changes can wait until polish.
