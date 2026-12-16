# Galaxy A35 acceptance checklist

Use the signed **Fitness Tracker 1.0.0** APK in the local project’s `release` folder. Start with synthetic entries. The phone results are pending until you run these checks.

## Install and prepare

1. Copy `Fitness-Tracker-1.0.0-2.apk` and the [starter food catalog](fitness_tracker_food_library_starter.json) to your phone. Open the APK in **My Files**. If Samsung blocks the installation, record the exact message and verify you’re using the signed file from this build. [Samsung Auto Blocker guidance](https://www.samsung.com/us/support/answer/ANS10003636/)
2. In **Settings → About phone → Software information**, record the Android version, One UI version and build number.
3. To verify offline behavior, enable airplane mode and check Wi-Fi is off. For scenarios 8 and 9, allow app notifications when testing delivery. Test notification denial separately.

If a previous installation uses a different signature and contains records you want to keep, export a full backup from that build before switching. Installing an update signed with the same release key preserves app storage. [Android app update requirements](https://developer.android.com/google/play/app-updates)

## Acceptance scenarios

| # | Try | Expected result | Result |
|---|---|---|---|
| 1 | Launch offline. Open all five tabs, Settings and Calendar. Close and reopen after adding a test entry. | All screens load and the entry stays saved. | Pending |
| 2 | Log 200 g of cooked skinless chicken breast. Create a custom food, then edit, backdate and delete test food entries. | Chicken shows 330 kcal and 62 g protein. Daily totals and charts follow each edit. | Pending |
| 3 | Build a Workout with a strength exercise. Record 12 reps at 8, 8 and 10 kg. Reopen after restart. | All three rows stay intact. Stats shows 312 kg × reps of volume. Duplicating a set and copying sets into the next session create editable rows. | Pending |
| 4 | Use **Workouts → Log activity → Walking** to log 5 km with calories blank. Log a second activity with a manual estimate. | Walking appears by itself. Only the entered estimate contributes to the calorie total. | Pending |
| 5 | Set a weekly goal for four strength Workouts. Schedule four, complete two and delete one completion. Test a separate Quest requiring two named Workouts. | Progress goes 0/4 → 2/4 → 1/4. Extra sessions for one named Workout don’t fill another’s requirement. | Pending |
| 6 | Edit the Workout template’s target sets after completing a session. | The completed session retains its original targets and performed sets. | Pending |
| 7 | Save a 5 g creatine dose. Save whey dose-only, then link a whey dose to a food log. | Creatine and dose-only whey add no calories. Linked food nutrition counts once. | Pending |
| 8 | Enable Workout reminders. Schedule a plan with a future reminder time. Reschedule, skip or complete another plan. Repeat with notifications denied. | Android can deliver the reminder. Plan changes update or cancel the old reminder. Logging works with permission denied. Samsung battery settings can delay delivery. | Pending |
| 9 | Set a calorie reference and enable the default 90% check-in. Save a food that crosses the threshold today. Drop below and cross again. Backdate a food edit. | The first crossing alerts once. A second crossing on the same day and a historical edit stay silent. | Pending |
| 10 | Use **Stats → Export Stats → Last 30 days** and save the ZIP in a Documents subfolder. Open it and check its manifest, daily totals and set rows. | The range is inclusive. CSVs are readable and unknown estimates are blank. Export works offline. | Pending |
| 11 | Import the starter catalog from Settings. Then change the ID and name of one valid item in a copy and import that file. Try a malformed file. | Existing IDs are flagged. The new food becomes searchable. Invalid inputs leave existing records intact. | Pending |
| 12 | Add a weight or circumference entry. Export a full backup, edit the measurement and restore the backup. Then select a malformed backup. | Preview requires confirmation. The measurement, charts, templates, plans, Quests and settings return. The invalid backup changes nothing. | Pending |
| 13 | Open a historical date and add or edit a food, activity or measurement. Schedule a Workout for that date. | Dates appear as DD-MM-YYYY. Plans and completed journal entries appear separately. | Pending |
| 14 | Use the app offline through logging, Stats, import and backup. | No account, server connection or paid service is needed. | Pending |
| 15 | Install the supplied APK and use the documented backup workflow. | The APK launches without a development server. Build, storage and recovery steps are documented. [Build and recovery guide](../app/README.md) | Pending |

For anything that fails, record the scenario number, exact steps, expected and actual result, and error text or a screenshot with synthetic data. Keep the backup separate from the Stats ZIP. Both file types are readable without an app-specific password.
