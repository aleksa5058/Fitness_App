# Personal Fitness Tracker — Implementation Specification v1.0.1

**Revision:** 1.0.1 — consolidated Codex handoff | **Updated:** 2026-12-16  
**Status:** Approved product scope and visual direction; implementation-ready baseline with explicit defaults.  
**Companion visual reference:** `fitness_tracker_forms_preview.html` (approved UI draft 0.1).  
**Intended reader:** Codex / developer implementing a personal Android app.

> **Build instruction:** Implement the v1.0 requirements below as a usable **offline Android application**, not a static UI mockup. Preserve the approved dark graphite/muted mint look. Do not silently invent network dependencies, account systems, AI integrations, recurring costs, or unrequested features. When a minor detail is unspecified, use the default described here and keep it easy to change. The prototype is visual guidance, not authoritative functional code.

## 1. Product vision and operating constraints

A single-user, mobile-first fitness journal for quick, structured recording of meals, supplements, exercise, and walking; flexible weekly workout planning; and clear, informative history and progress. The user enters data manually, including data for earlier dates. The app should take minimal time to use.

The product has **three pillars**:

1. **Nutrition:** preloaded generic food values, custom foods, logged intake and macros, creatine/whey.
2. **Workouts & activities:** user-defined exercises, reusable **Workouts** (groups of exercises), one program, performed sessions, flexible planning, and **Weekly Quests**.
3. **Statistics & data:** calendar/history, basic charts, weekly progress, and exportable analyzable records.

**Core constraints:** Android-first; offline-first; no account; no cloud server; no AI/API calls; no subscription, food database billing, or recurring operating expenses. No advertisements or social features. Optimize for one person's daily use, not a multi-user product.

**Target hardware/OS:** Samsung Galaxy A35, user-reported **Android 17 / One UI 9.0**, primary installation and manual QA target. Android 17 is API 37. Do not hardcode UI behavior around Samsung-specific APIs. Build an installable Android APK, not only an Expo web page. Choose supported compile/target SDK settings based on the current installed toolchain; compatibility with Android 17 is mandatory, but a literal `targetSdkVersion=37` is not required if it conflicts with supported Expo tooling. A lower `minSdkVersion` is acceptable if naturally supported. Validate actual device OS/build when testing rather than assuming it from the model name.

## 2. Approved user interface

**Approved design:** `fitness_tracker_forms_preview.html`. Use its visual language and organization as the initial target (not a claim that all prototype buttons currently work).

**Palette / styling baseline:** background `#0D1110`; panels `#171D1B`; raised fields `#202824`; dark mint `#244739`; active accent `#59AE8D`. Crisp sans-serif type, high-contrast text, rounded but restrained cards, minimal decoration, accessible touch targets and Android back behavior. Theme customization is **deferred**.

**Five bottom-navigation tabs:** **Today**, **Nutrition**, **Workouts**, **Stats**, **Quests**. A calendar button is accessible from Today and relevant history screens. A prominent persistent **+** opens a bottom sheet of entry types: Food, Workout, Activity, Supplement, Measurement. Settings is accessible through a small gear icon on Today (not a sixth bottom tab).

**Screens / forms:**

- **Today:** current local date; daily calories and protein vs reference target; recorded movement/exercise; estimated exercise expenditure; progress of active Weekly Quests; recent logs; quick +; calendar shortcut. No mandatory body weight entry.
- **Nutrition:** date selector, logged foods and supplements, calorie/macronutrient totals, add food, search/edit food library, and custom-food form.
- **Food entry:** choose library food or one-off item; editable consumed amount and unit; computed kcal, protein, carbs, fat; date/time; optional meal label (breakfast/lunch/dinner/snack/other), optional notes; save/cancel.
- **Custom food editor:** name, basis (`100 g`, `100 ml`, or serving with explicit serving quantity/unit), kcal/protein/carbs/fat for that basis; optional brand/notes; preview and validation.
- **Supplement entry:** type (Creatine / Whey), dose (g), date/time, notes; whey can link to an existing food log or add a food log from the library to prevent double counting.
- **Workouts:** single active Program; reusable workout cards; separate exercise library and create/edit workout controls; planned schedule; begin or manually log completed workout.
- **Exercise editor:** name, tags, optional tutorial URL/description, chosen measurement fields, default targets. Metric selections change the logging form.
- **Workout editor:** name, ordered exercises, targets for each, add/remove/reorder; changes to templates do not alter old completed sessions.
- **Workout session:** start from workout or log historically; per-exercise records with actual values, flexible per-set reps/load; option to skip planned exercises; date/time, notes, estimated kcal for entire session; save as completed. Clearly distinguish target from actual.
- **Standalone activity:** select/create an activity such as Walking; show enabled fields only (e.g. distance, duration, kcal estimate); date/time; save.
- **Quests:** Monday–Sunday weekly progress, completed/target, create/edit quests, progress from recorded actuals only.
- **Stats:** simple chart selection and date range, nutrition, exercise progression, activity, optional body measurements; **Export Stats** button.
- **Calendar / Daily journal:** choose date; actual food, supplements, completed workouts/activities and planned workouts clearly separated; tap to edit; delete with confirmation; create late entries.
- **Settings:** nutritional targets, units, notification toggles and timing, import food library JSON, export stats, full backup, restore/import backup, basic privacy/data management.

All editable entries must have working edit/delete actions in the real app. The visual prototype's inert edit labels are not indicative of final functionality. Show clear empty states and validation; don't use fake or hardcoded dashboard statistics once the app is functional.

## 3. Terminology and model relationships

| Term | Definition |
|---|---|
| **Program** | Top-level collection of reusable workouts, schedules, and weekly quests. One active program in v1.0. |
| **Workout** | Named reusable group of exercises (formerly called *Workday*). |
| **Exercise / Activity** | User-created trackable item with type/tags and its own selected metrics. Walking, rows, archery, fencing, cycling, etc. are all possible. |
| **Workout session** | An actual completed performance of a workout, with dated performed exercise records. |
| **Standalone activity log** | A completed individual exercise/activity outside a workout. |
| **Planned workout** | Optional calendar event with intended date/time; not actual activity. |
| **Weekly Quest** | Measurable flexible goal evaluated for a Monday–Sunday week from actual logged activity. |
| **Food definition** | Reusable generic or user-created item with nutrition per defined unit. |
| **Food log** | Dated consumed amount with stored nutritional figures for statistics. |

Do not count a planned session in completed workout counts. Distinguish plan/template IDs from completed record IDs and keep actuals independent.

## 4. Functional requirements

### 4.1 Nutrition and supplements

1. Bundle a **small generic baseline food catalog** (common meats, eggs, rice, oats, bread, tortilla/wrap, dairy, produce, nuts, oils and other everyday staples). All reference values are **approximate**. Support locale-independent storage; display with sensible decimal precision. A separate seed JSON example is provided as `fitness_tracker_food_library_starter.json` and can be expanded/corrected before shipping.
2. Browse/search foods by name; select a food and enter quantity. Per-100 g/mL foods are scaled linearly: `loggedValue = basisValue × consumedQuantity / basisQuantity`.
3. Allow custom foods and one-off manual food log entries. Users can adjust nutritional values manually; do not silently force model estimates or download food data.
4. Store timestamps, quantities, food links, and the **effective nutrient values used for each food log**, so aggregate reports remain coherent even when library entries are updated. Corrections to history happen through editing logs. Do not implement automatic historical propagation in v1.0; optional bulk recalculation can be considered later.
5. Daily calories, protein, carbohydrates, fat = sum of recorded food logs for that local day. Allow entries for past days and corrections to quantities.
6. Supplement types in v1.0: **Creatine** and **Whey protein**. Track dose in grams and notes. Creatine contributes no assumed calories. Whey: user chooses **dose-only** (no automatic nutrition added) OR **log whey as food** (nutrition added once through a food log linked to the supplement). The UI must explain this and prevent unintentional double counting.
7. Daily calorie and protein reference targets are editable; they are informational, not mandatory hard limits.

### 4.2 Exercise library and workout logging

1. All exercise definitions can be created manually; no mandatory preloaded exercise library. The user can add strength, walking, swimming, archery, fencing, jump rope, hiking, cycling, etc. without a code change.
2. Every exercise has an ID, name, optional description/reference URL, category/tags, enabled metric fields, and optional default targets.
3. Supported v1.0 metric **types**: `sets`, `reps`, `load_kg`, `duration_min`, `distance_km`, `count`, `score`, `estimated_kcal`. Sets/reps may be enabled for any exercise but need not be enabled for cardio. Use sensible initial metric selections for `Strength`, `Cardio`, and `Custom` types, and let users change them.
4. Strength logs support individual set rows with **actual repetitions and load** per set. Example: three rows `12 @ 8 kg`, `12 @ 8 kg`, `12 @ 10 kg`. The log must not assume all sets used the same load. Optional per-set note/side is acceptable; precise one-arm conventions deferred.
5. Cardio/other activities use their chosen metrics. Example Walking: `distance_km=5`, optional `duration_min`, `estimated_kcal`.
6. Users can create and edit reusable **Workouts** as ordered groups of exercise definitions with suggested targets. A Workout can contain exercises of different types.
7. Completing a Workout creates one **workout session** holding performed actuals. Users can skip/remove a planned exercise from a particular session without modifying the template. Support a standalone completed activity log without a workout.
8. Allow user-input **estimated calories burned** at the workout-session OR standalone-activity level, with an optional note/source flag (e.g. manual estimate). **Do not add a session total to the sum of its exercise kcal fields**; use a single authoritative expenditure amount per completed activity/session to avoid double counting. If a workout has multiple exercise calorie estimates, explicitly choose whether the session uses their sum or an override—default to sum only when no overriding session estimate exists.
9. Do not automatically mark the workout complete from a schedule reminder. Every actual is editable and deletable, with date/time adjustable.

### 4.3 Program, planning and Weekly Quests

1. One program exists/one active at a time for v1.0. Create reusable Workouts within it.
2. A user can optionally schedule a Workout on a date/time and select a reminder lead time (default **60 minutes**, configurable). Scheduling is optional; workouts can be completed whenever convenient.
3. Weekly Quest rules: Monday 00:00 to following Monday 00:00 in **device local timezone**. Progress reflects actual completed records whose local date belongs to that week.
4. Quests support simple numeric goals such as completed strength workouts (e.g. **4 weekly**), activity session count, total recorded walking distance, or total activity duration. Quest details should specify an eligibility filter (e.g. tag/type/workout) and target value/unit.
5. One completed workout session counts **once** for a matching workout-count Quest regardless of how many exercises it contains. Standalone activities count only for appropriate quests. A user's historical edits or deletions immediately recalculate progress. No penalty, forced streak, or arbitrary points.
6. Scheduled-but-unperformed workouts are shown as scheduled, never counted as achieved. Rescheduling and skipping are allowed.

### 4.4 Stats and calendar

1. Data source for all charts is **recorded history**, not template targets or scheduled work.
2. Daily/weekly intake totals: kcal and macros. Show a simple daily kcal chart and protein chart.
3. Exercise progression: selected exercise, logged dates, highest performed load and/or total repetitions and volume (`sum(reps × load)` where both exist). Make the measure and units visible.
4. Activity charts: distance, duration, number of sessions, estimated calories expended; weekly quest completion.
5. Optional weight/circumference records and simple chart. Do not block the app until measurements are entered.
6. Calendar distinguishes scheduled sessions from completed sessions; shows daily journal entries and allows editing and late entry.
7. **Calorie reporting:** `activity_adjusted_intake_kcal = recorded_food_kcal − recorded_exercise_kcal`. Include daily and weekly totals. This figure is **not** real deficit/surplus or TDEE and must never be labeled "fat loss" or "calorie deficit". When expenditure is unknown, show it as unreported and indicate the derived result covers **logged** exercise only. Never invent a kcal value for an activity merely because distance or duration exists.
8. All charts and totals update after create/edit/delete/import actions. Use simple readable visuals for v1.0; overlays and correlations deferred.

### 4.5 Notifications

1. Notifications are device-local and **optional**. Settings screen provides on/off controls and relevant preferences; no sound/vibration-specific customization required.
2. Workout reminder: schedule when a planned workout receives a date/time and notifications are enabled; default lead time **1 hour**. Cancel/recompute on edit/delete/complete. Respect Android permission denial; logging must work without notifications. Avoid promising exact delivery under Android battery/background restrictions.
3. Gentle calorie heads-up: on a food entry save, if **recorded** daily intake first crosses a configurable percentage of the daily calorie **reference** (suggest initial default **90%**, off until enabled), notify at most once per local day per crossing. Never block saving or shame/penalize the user. No alert for historical-day edits. After edits, reevaluate crossing state sensibly; avoid repeated notification spam.
4. Optional weekly reminder near the end of the week (suggest Sunday evening, off by default).

### 4.6 Export, import, and recovery — v1.0 MUST-HAVE

**A. Export stats for analysis (new confirmed requirement)**

- From **Stats** and **Settings**, provide **Export Stats** with date-range controls: last 7 days, last 30 days, this week, last 12 weeks, all time, or custom range.
- Export user-readable **CSV files** for direct analysis by ChatGPT, spreadsheets or another person. At minimum: `daily_summary.csv`, `food_logs.csv`, `supplement_logs.csv`, `workout_sessions.csv`, `exercise_sets.csv`, `activity_logs.csv`, `weekly_quests.csv`, `body_measurements.csv` (empty files may contain headers). Include IDs/dates/units, source/estimate flags, and timestamps as appropriate. Preserve raw logged records **and** useful daily rollups; don't export only pictures of charts.
- CSV must have stable column headings, `UTF-8` encoding, dates as ISO 8601, numeric cells unformatted (decimal point), and **no private device identifiers**. Every export should have a date-range note / metadata file (`manifest.json` or `README.txt`) describing units and calculation caveats.
- Package multiple files into **one ZIP** (recommended). Use Android share/save sheet so user can store on device or send/upload to ChatGPT. An additional human-readable Markdown summary is optional, not required.
- Exports work **offline**, contain only requested user data and no passwords/tokens. Users choose when and where to share them. CSV exports are intended for **analysis**, not re-import/restore.

**B. Import food library from PC-created JSON (new confirmed requirement)**

- Settings → Food Library → **Import JSON**. Select a local `.json` file through the Android document picker (including files transferred from a PC). No network required.
- Validate schema version, entry IDs (if given), names, measurement basis, calories and macro numeric values, duplicates, and nonnegative quantities. Display a preview: count valid/invalid/new/duplicates; allow **Import valid items** with explicit duplicate strategy.
- **Default duplicate strategy:** import new foods, skip exact matching IDs. For equivalent names with different IDs, flag as potential duplicates and let user skip or import separately. Do not silently overwrite user foods.
- Use a **transaction**, with a clear result report. Invalid rows should never corrupt existing foods; importing an invalid file should not modify existing data. Store source=`imported`, schema version and optional origin note. Support editing imported foods afterward.
- Use the schema in §6 and a real starter JSON example file. A JSON catalog is not an app backup; importing it must not erase food logs or other user data.

**C. Full local backup / restore (v1.0)**

- Settings → **Export Backup**: export complete app data including foods, all logs, exercise definitions, workouts, program, quests, schedules and settings in a **versioned JSON backup**, optionally ZIP-compressed. Backup should preserve referential integrity and original IDs, and identify app/schema version/date.
- Settings → **Restore Backup**: preview the selected file; validate schema/references; ask for explicit confirmation before **replace-all** restore. Use a transaction/rollback so a failed restore does not destroy the current database. No cloud synchronization needed.
- Importing a **food catalog** is distinct from restoring a **full backup**. Never confuse the buttons or the semantics.

## 5. Persistence, privacy, and implementation architecture

**Recommended stack:** React Native + Expo + TypeScript; SQLite through `expo-sqlite`; native/local notification package (`expo-notifications`); document picker / file access (`expo-document-picker`, `expo-file-system`) and Android share/save intents (`expo-sharing` or Android Storage Access Framework as supported). Use a stable current Expo SDK compatible with Android 17; document actual versions in README. A lightweight UI/chart solution is sufficient. No web backend.

- Single local SQLite database, explicit schema migrations/versioning, transaction-safe writes, stable UUIDs (or equivalent), and foreign keys.
- Store times as ISO 8601 UTC timestamps plus local date/timezone information needed for calendar/weekly grouping; include date-only semantics for manually backdated entries. Avoid UTC midnight causing entries to move dates in Serbian time zone.
- Preferred canonical units: grams, milliliters, kilograms, kilometers, minutes, kilocalories. No hidden unit conversions; optional display units can be postponed.
- Use explicit categories and metric configuration, not a separate database table for each new activity type. A normalized metric-value table or validated structured JSON metrics attached to sessions is acceptable if queries/exports work cleanly.
- **Suggested tables/entities** (names are flexible): `app_settings`, `food_definitions`, `food_logs`, `supplement_logs`, `exercise_definitions`, `exercise_metric_configs`, `programs`, `workout_templates`, `workout_template_exercises`, `planned_sessions`, `completed_workout_sessions`, `completed_exercise_logs`, `exercise_sets`, `standalone_activity_logs`, `weekly_quests`, `body_measurements`, `notification_state`, and migration metadata.
- On initial setup, seed the generic library exactly once, avoiding duplicates. Distinguish bundled, custom, imported foods in `source`.
- Numeric validation: no negative grams/reps/sets/kcal/measurements; optional fields must remain blank/unknown rather than coerced to zero. Calorie/protein goals optional. Handle rounding in display, not in the internal sums. Prevent double counting exercise expenditure and whey nutrition.
- Show error messages for import failures, save failures, invalid units and permission denial. Test fully offline and after app restart.
- Avoid analytics, crash telemetry, ad SDKs, or remote sharing by default. Only explicit user share/export sends data outside the app.

## 6. Food library JSON format (v1)

Use **one document** with `schemaVersion: 1`, `kind: "fitness_tracker_food_library"`, `foods` array. Each food contains `name`, `basis` (`quantity`, `unit`: `g`, `ml`, or `serving`), `nutrition` (`kcal`, `protein_g`, `carbs_g`, `fat_g`); optional `id`, `brand`, `notes`, `source`. For servings, define `basis.quantity=1`, `basis.unit="serving"`; the user's consumed count scales the nutrient values. For per 100 g foods, `basis.quantity=100`, `basis.unit="g"`.

```json
{
  "kind": "fitness_tracker_food_library",
  "schemaVersion": 1,
  "foods": [
    {
      "id": "generic-chicken-breast-cooked",
      "name": "Chicken breast, cooked, skinless",
      "basis": { "quantity": 100, "unit": "g" },
      "nutrition": { "kcal": 165, "protein_g": 31, "carbs_g": 0, "fat_g": 3.6 },
      "source": "generic_estimate",
      "notes": "Approximate; adjust for recipe and preparation."
    }
  ]
}
```

Validation defaults: `kind` and `schemaVersion` required; `foods` must be nonempty for an import; name nonblank; numeric values finite, >=0; basis quantity >0; recognized basis unit; IDs treated as stable string identifiers when provided. Import must handle reasonable file size and reject malformed JSON gracefully. Accept no executable code or external remote URLs through this mechanism.

## 7. Statistics CSV minimum columns

Export files may include additional columns, but maintain at least the following:

| File | Minimum useful fields |
|---|---|
| `daily_summary.csv` | `date`, `food_kcal`, `protein_g`, `carbs_g`, `fat_g`, `logged_exercise_kcal`, `activity_adjusted_intake_kcal`, `workout_count`, `activity_count`, `distance_km`, `duration_min` |
| `food_logs.csv` | `id`, `timestamp`, `local_date`, `food_name`, `quantity`, `unit`, `kcal`, `protein_g`, `carbs_g`, `fat_g`, `source`, `notes` |
| `supplement_logs.csv` | `id`, `timestamp`, `local_date`, `supplement_type`, `dose_g`, `linked_food_log_id`, `notes` |
| `workout_sessions.csv` | `id`, `timestamp`, `local_date`, `workout_name`, `session_kcal`, `notes` |
| `exercise_sets.csv` | `session_id`, `exercise_name`, `set_number`, `reps`, `load_kg`, `notes` |
| `activity_logs.csv` | `id`, `timestamp`, `local_date`, `activity_name`, `distance_km`, `duration_min`, `estimated_kcal`, `notes` |
| `weekly_quests.csv` | `week_start`, `quest_name`, `metric`, `target`, `actual`, `unit`, `completed` |
| `body_measurements.csv` | `id`, `timestamp`, `local_date`, `measurement_type`, `value`, `unit`, `notes` |

**Important:** Exports must retain session exercise metrics not expressible as sets (for example archery score, fencing count); either extend `exercise_sets.csv` with custom fields or include an additional `exercise_metrics.csv` with `log_id`, `metric_key`, `numeric_value`, `unit`. JSON backup must preserve all metric configurations and values.

## 8. Core calculations and rules

- **Food nutrients:** multiply by actual quantity ÷ reference basis quantity. Respect unit consistency.
- **Daily food calories/macros:** sum food logs by local date, not food definition values directly.
- **Activity calories:** sum authoritative completed workout-session expenditure and standalone activity expenditure **once each**. If unknown, report as not entered for that event, not as an invented zero estimate.
- **Activity-adjusted intake:** `recorded_food_kcal - sum(known_logged_exercise_kcal)`; label as such and always include note: **not a true caloric deficit**. Weekly figures are aggregations of recorded daily values.
- **Workout counts:** count completed workout session IDs, not individual exercises and not schedules.
- **Strength volume:** sum logged sets with `reps * load_kg`; surface ambiguity for unilateral work in help text, don't make physiological claims.
- **Quests:** calculate Monday–Sunday by local dates and filter completed records according to each quest; after changes, recompute.
- **Calorie heads-up:** compare current logged calories against configurable daily target percentage only after current-day food saves; avoid duplicating alerts, and allow disabling.

## 9. Acceptance criteria / manual test scenarios

A Codex implementation is not ready for initial use unless these all pass:

1. On Android, start app while **offline**; switch all five tabs, open Settings and Calendar, and restart without losing data.
2. Add one generic and one custom food. Log 200 g of a food whose per-100 g value is 165 kcal / 31 g protein; see **330 kcal / 62 g protein**. Edit quantity, backdate, delete; daily totals/chart follow.
3. Create an exercise with tags and selected metrics; add it to a Workout. Complete it with sets `12 @ 8 kg`, `12 @ 8 kg`, `12 @ 10 kg`. Logs and charts preserve **three different set values** after restart.
4. Log standalone Walking at 5 km; leave kcal blank if unknown. Also log another activity with manually entered kcal; show the correct logged-exercise total without counting blank kcal as an estimate.
5. Create Weekly Quest **4 strength workouts**. Completing two separate qualifying sessions shows **2/4**; merely scheduling four shows **0/4**; removing one completed session reduces progress.
6. Change a Workout's proposed target; past completed sessions remain unchanged.
7. Enter creatine 5 g and whey dose. If whey nutrition is linked to a food log, calorie totals include it **once**, not twice.
8. Enable a local scheduled-workout reminder and confirm permission and scheduling flow; deny permission and confirm the rest of the app still works. Edit/delete the plan and avoid stale reminders where supported.
9. Food intake reaching the optional threshold yields **at most one gentle alert** for that local day; editing old dates does not notify.
10. Select **Export Stats → Last 30 days**. Receive a shareable/saveable ZIP with parseable CSVs + metadata, truthful date range, correct rows, headings and figures; no internet needed.
11. Create a food JSON on a PC matching §6, transfer it to Android, import it from local storage, preview valid items, confirm; food becomes searchable. Invalid JSON/duplicates cannot corrupt existing entries.
12. Export complete backup, change/delete data, restore deliberately; all templates, food definitions/logs, sessions, quests, settings and history return intact. Invalid backup leaves current data unchanged.
13. Calendar distinguishes scheduled workouts from completed records; all logs can be entered/edited for an earlier date.
14. No account, login, AI calls, backend, paid libraries requiring a subscription, or persistent internet dependency is required.
15. Deliver reproducible project with README covering install/build APK, run on Galaxy A35, commands/tests, data locations, imports/exports, and known limitations.

## 10. Implementation phases for Codex

1. **Project foundation:** Expo/TypeScript app, theme/tabs, Android build, SQLite and migrations, seed foods, data-service layer, date/unit utilities.
2. **Nutrition:** food library (seed/custom/import), intake logs, supplements, targets and dashboard summaries.
3. **Exercise system:** exercise definitions, metric configuration, Workout templates, per-set/session logging and independent activities.
4. **Planning and Quests:** one Program, calendar/planned sessions, weekly quest evaluation, local notifications.
5. **Statistics and exports:** charts, activity-adjusted intake labeling, CSV ZIP export, local backup/restore.
6. **QA and packaging:** validate all acceptance cases on Android 17/One UI 9.0 if available, fix usability issues, create installable APK and README.

Prefer small, testable milestones with a working build each time. Build working data flows before decorative polish. Do not change approved navigation or design language without a clear reason.

## 11. Release scope, research decisions, and security review plan

**Feature freeze for v1.0 (confirmed 2026-12-16):** Build only the approved baseline scope above. Do not incorporate the following competitor-inspired convenience features into v1.0 unless specifically requested later. These are **high-priority v1.1** items, likely to follow initial real-world testing:

1. Show previous workout/set values while logging a new session and offer copy-forward.
2. Surface recently used and frequently used foods and exercises for quick repeat logging.
3. Save and log reusable meals/recipes consisting of multiple foods and quantities.

**Competitor research (informational, not a dependency):** Hevy and FitNotes illustrate strength logging and history; Cronometer illustrates reusable meals; Loop Habit Tracker illustrates simple progress indicators without mandatory daily streaks; MyNetDiary illustrates integrated health tracking. Reuse sensible interaction patterns, not copyrighted branding, assets, source code, or UI layouts. No third-party integration is required in v1.0.

**Security baseline (v1.0 required):**

- All personal records reside in app-private on-device storage. Avoid broad storage permissions, unnecessary Android permissions, third-party analytics, account creation, and internet requests. Review Android manifest and transitive dependencies for unexpected permissions.
- Use system document picker / share targets for file transfer. Exports leave app-private storage only after an explicit action; warn that unencrypted exported CSV/JSON/ZIP files can be read by anyone who receives them. Do not claim the database is end-to-end or application-level encrypted.
- Treat imported JSON and backup files as untrusted. Enforce a documented maximum size, validate schemas/units/number ranges, reject malicious or malformed content gracefully, and use database transactions so failed operations do not partially change user data.
- Ensure export file paths and temporary working files are private until shared; clean them up when safe. Do not export account/device identifiers or secrets.
- Make Android OS backup policy explicit and document whether Android's system/cloud backup includes app data; do not silently describe all data as device-only if automatic system backup is enabled.
- Support manual full backup and restore, and test on a clean installation. Device loss, uninstall, and database corruption are major practical risks.
- Conduct a **post-implementation code and dependency review before trusting the APK with real data**. Review permissions, dependency versions, storage, import/export, backup behavior, release signing, and actual network usage. Security is a design goal, not a guarantee merely because generated code uses SQLite.
- App lock and application-level encryption are optional future enhancements, not requirements for v1.0.

**Requirements priority:** If a newer section contradicts an older minor preference, follow the explicit v1.0 feature freeze and most recent confirmed user decisions. For actual unresolved technical constraints, document a supported trade-off rather than improvising silently.

## 12. Explicit v1.1+ backlog

- **High priority:** previous workout values / copy-forward; recently used and frequently used food/exercise shortcuts; reusable multi-item meals.
- AI natural-language entry/chatbot and AI food estimation (only if user opts into associated cost).
- Multi-program/profile support, importable exercises/workout templates/programs (food JSON import is **v1.0**).
- Advanced multiseries/comparative charting, correlations, personalized exercise/nutrition suggestions.
- Broader Quest Log / gamification, achievements and streaks.
- Health Connect/phone sensor automatic activity capture, optional exercise calorie estimation from MET/intensity, barcode scanning and remote food databases.
- Alternate light/color themes and richer notification options.
- Fine-grained historical food-library propagation/bulk correction; v1.0 edits individual logs explicitly.

## 13. Handoff and references

**Supply Codex with these four files:**

- `fitness_tracker_spec_v1_0_1.md` — source of truth for functionality and acceptance tests.
- `fitness_tracker_forms_preview.html` — approved look, layout and visual references only; some controls are prototype-only.
- `fitness_tracker_food_library_starter.json` — example importable food catalog and seed-data starting point (nutritional values are rough and user-editable).
- `CODEX_START_HERE.md` — short build sequence and instruction prompt.

**Initial Codex request:** *Read the spec and visual prototype. Implement the app in staged milestones, starting with a runnable Android app shell and SQLite data layer. Keep everything offline, follow the UI palette and five-tab navigation, and verify requirements against acceptance tests. Use the supplied JSON as initial seed data and as an import test case. Build an APK for physical-device testing. Document anything that cannot be implemented exactly and propose a safe alternative rather than silently omitting it.*

### Engineering reference notes (verified December 2026)

- Android 17 / API 37: https://developer.android.com/about/versions/17/summary
- Expo SQLite: https://docs.expo.dev/versions/latest/sdk/sqlite/
- Expo Document Picker: https://docs.expo.dev/versions/latest/sdk/document-picker/
- Expo FileSystem: https://docs.expo.dev/versions/latest/sdk/filesystem/
- Android Storage Access Framework: https://developer.android.com/training/data-storage/shared/documents-files/

These technical API references guide implementation and are not app dependencies requiring internet access at runtime.
