# Codex handoff — Personal Fitness Tracker

This directory contains the **approved v1.0 Android fitness tracker requirements**, visual reference, and food seed data. All files are local; no hosted app or backend is included.

## Files

- `fitness_tracker_spec_v1_0_1.md`: **source of truth** for feature scope, data rules, UI flows, security requirements, exports, and acceptance tests.
- `fitness_tracker_forms_preview.html`: approved dark graphite + muted mint mobile UI **reference**, not working application code. The prototype's edit controls are demonstrative only; the finished app must make records editable.
- `fitness_tracker_food_library_starter.json`: sample generic food catalog; use it for initial seed and JSON import testing. Nutrition estimates are approximate.

## Initial message for Codex

> Read all attached files, especially `fitness_tracker_spec_v1_0_1.md`. Build a real installable offline-first Android app for a Samsung Galaxy A35 (user reports Android 17 / One UI 9.0), using React Native + Expo + TypeScript + SQLite unless a concrete supported alternative is necessary. Preserve the approved HTML mockup's five-tab navigation and graphite/mint visual theme. Implement v1.0 only; do **not** quietly add high-priority v1.1 backlog features or cloud/AI services. Begin with a working Android project shell, persistent SQLite schema and migrations, then implement Nutrition, Workouts, Weekly Quests/Calendar, Stats, notifications, JSON food import, CSV/ZIP stats export, and complete backup/restore in small verifiable milestones. Review current library/SDK compatibility and document actual versions; don't assume the requested Android OS requires `targetSdkVersion=37` if unsupported by the selected toolchain. Create tests and document how to build an APK. If a requirement is blocked, explain it and propose an alternative before silently dropping it. Finish by verifying the specification's acceptance scenarios and preparing the code for a later security review.

## Scope reminders

- No AI, account, cloud server, subscriptions, or mandatory internet for v1.0.
- Manual input using structured forms; entries are editable, deletable and backdateable.
- Weekly goals are called **Weekly Quests**. A **Workout** is a reusable group of exercises.
- 'Food intake minus logged exercise calories' is **activity-adjusted intake**, not a true energy deficit.
- JSON food import is **v1.0**. Exercise/program imports are future work.
- **High-priority v1.1:** show previous exercise values, quick recent/frequent items, reusable meals.
- Make local backups and stats exports safe and usable, and avoid unintended network access.

## Suggested implementation order

1. Android project scaffold, navigation/theme, persistent SQLite schema and migrations.
2. Food library, editable food/supplement logs and daily totals.
3. Exercise definitions, Workout templates, actual sessions and activity logs.
4. Weekly Quests, calendar scheduling, optional device notifications.
5. Charts, stats CSV ZIP export, JSON food import, complete backup/restore.
6. Device QA, restore tests, Android permissions audit, reproducible APK build.
