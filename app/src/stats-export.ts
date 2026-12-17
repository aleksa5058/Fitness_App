import { strToU8, zipSync } from "fflate";
import {
  dailySummary,
  questWeeks,
  weeklySummary,
  type Range,
  type Records,
} from "./stats.ts";
import type { Training } from "./training";
import { portion } from "./food.ts";

type Cell = string | number | boolean | null | undefined;
export function csv(headers: string[], rows: Cell[][]) {
  const encode = (value: Cell) => {
    if (value === null || value === undefined) return "";
    if (typeof value !== "string") return String(value);
    const safe = /^[\s\u0000-\u001f]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(value)
      ? "'" + value
      : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return (
    [headers.join(","), ...rows.map((row) => row.map(encode).join(","))].join(
      "\r\n",
    ) + "\r\n"
  );
}

const summaryFields = [
  "date",
  "food_kcal",
  "protein_g",
  "carbs_g",
  "fat_g",
  "logged_exercise_kcal",
  "activity_adjusted_intake_kcal",
  "workout_count",
  "activity_count",
  "distance_km",
  "duration_min",
  "exercise_estimate_count",
  "food_count",
  "hydration_ml",
] as const;
const metricUnits: Record<string, string> = {
  sets: "sets",
  reps: "reps",
  load_kg: "kg",
  duration_min: "min",
  distance_km: "km",
  count: "count",
  score: "points",
  estimated_kcal: "kcal",
  incline_percent: "%",
};
const estimateSource = (log: Training) =>
  log.kcal === null
    ? ""
    : log.kcal_override === null
      ? "exercise_estimates"
      : "manual_override";

export function exportFiles(
  records: Records,
  range: Range,
  today: string,
  generatedAt: string,
) {
  const days = dailySummary(records);
  const weeks = weeklySummary(days);
  const sets: Cell[][] = [];
  const metrics: Cell[][] = [];
  for (const session of records.training) {
    session.entries.forEach((entry, index) => {
      if (entry.skipped) return;
      entry.sets.forEach((set, number) => {
        sets.push([
          session.id,
          entry.exercise.name,
          number + 1,
          set.reps,
          set.load_kg,
          "",
          entry.exercise.id,
          index + 1,
          session.local_date,
          session.kind,
        ]);
      });
      for (const [metric, value] of Object.entries(entry.values)) {
        metrics.push([
          session.id,
          metric,
          value,
          metricUnits[metric],
          entry.exercise.id,
          entry.exercise.name,
          index + 1,
          session.local_date,
          session.kind,
        ]);
      }
    });
  }
  return {
    "hydration_logs.csv": csv(
      [
        "id",
        "timestamp",
        "local_date",
        "amount_ml",
        "notes",
        "local_time",
        "timezone",
      ],
      records.hydration.map((row) => [
        row.id,
        row.timestamp,
        row.local_date,
        row.amount_ml,
        row.notes,
        row.local_time,
        row.zone,
      ]),
    ),
    "recipe_ingredients.csv": csv(
      [
        "food_log_id",
        "recipe_id",
        "ingredient_number",
        "food_id",
        "food_name",
        "quantity",
        "unit",
        "kcal",
        "protein_g",
        "carbs_g",
        "fat_g",
      ],
      records.recipeEntries.flatMap((entry) =>
        entry.ingredients.map((ingredient, index) => {
          const amounts = portion(
            ingredient,
            ingredient.quantity,
            ingredient.basis,
          );
          return [
            entry.food_log_id,
            entry.recipe_id,
            index + 1,
            ingredient.food_id,
            ingredient.name,
            ingredient.quantity,
            ingredient.unit,
            amounts.kcal,
            amounts.protein,
            amounts.carbs,
            amounts.fat,
          ];
        }),
      ),
    ),
    "daily_summary.csv": csv(
      [...summaryFields],
      days.map((day) => summaryFields.map((key) => day[key])),
    ),
    "weekly_summary.csv": csv(
      ["week_start", ...summaryFields.slice(1)],
      weeks.map((week) => summaryFields.map((key) => week[key])),
    ),
    "food_logs.csv": csv(
      [
        "id",
        "timestamp",
        "local_date",
        "food_name",
        "quantity",
        "unit",
        "kcal",
        "protein_g",
        "carbs_g",
        "fat_g",
        "source",
        "notes",
        "food_id",
        "meal",
        "local_time",
        "timezone",
      ],
      records.food.map((row) => [
        row.id,
        row.timestamp,
        row.local_date,
        row.name,
        row.quantity,
        row.unit,
        row.kcal,
        row.protein,
        row.carbs,
        row.fat,
        row.source,
        row.notes,
        row.food_id,
        row.meal,
        row.local_time,
        row.zone,
      ]),
    ),
    "supplement_logs.csv": csv(
      [
        "id",
        "timestamp",
        "local_date",
        "supplement_type",
        "dose_g",
        "linked_food_log_id",
        "notes",
        "local_time",
        "timezone",
      ],
      records.supplements.map((row) => [
        row.id,
        row.timestamp,
        row.local_date,
        row.kind,
        row.dose,
        row.linked_id,
        row.notes,
        row.local_time,
        row.zone,
      ]),
    ),
    "workout_sessions.csv": csv(
      [
        "id",
        "timestamp",
        "local_date",
        "workout_name",
        "session_kcal",
        "notes",
        "source_workout_id",
        "energy_estimate_source",
        "local_time",
        "timezone",
      ],
      records.training
        .filter((row) => row.kind === "Workout")
        .map((row) => [
          row.id,
          row.timestamp,
          row.local_date,
          row.name,
          row.kcal,
          row.notes,
          row.source_workout_id,
          estimateSource(row),
          row.local_time,
          row.zone,
        ]),
    ),
    "exercise_sets.csv": csv(
      [
        "session_id",
        "exercise_name",
        "set_number",
        "reps",
        "load_kg",
        "notes",
        "exercise_id",
        "exercise_position",
        "local_date",
        "session_kind",
      ],
      sets,
    ),
    "exercise_metrics.csv": csv(
      [
        "log_id",
        "metric_key",
        "numeric_value",
        "unit",
        "exercise_id",
        "exercise_name",
        "exercise_position",
        "local_date",
        "session_kind",
      ],
      metrics,
    ),
    "activity_logs.csv": csv(
      [
        "id",
        "timestamp",
        "local_date",
        "activity_name",
        "distance_km",
        "duration_min",
        "estimated_kcal",
        "notes",
        "energy_estimate_source",
        "local_time",
        "timezone",
      ],
      records.training
        .filter((row) => row.kind === "Activity")
        .map((row) => [
          row.id,
          row.timestamp,
          row.local_date,
          row.name,
          row.entries[0]?.values.distance_km,
          row.entries[0]?.values.duration_min,
          row.kcal,
          row.notes,
          estimateSource(row),
          row.local_time,
          row.zone,
        ]),
    ),
    "weekly_quests.csv": csv(
      [
        "week_start",
        "quest_name",
        "metric",
        "target",
        "actual",
        "unit",
        "completed",
        "quest_id",
        "filter_kind",
        "filter_value",
      ],
      questWeeks(records, range, today).map((row) => [
        row.date,
        row.quest.name,
        row.quest.metric,
        row.quest.target,
        row.actual,
        row.unit,
        row.completed,
        row.quest.id,
        row.quest.filter_kind,
        row.quest.filter_value,
      ]),
    ),
    "weekly_quest_workouts.csv": csv(
      [
        "week_start",
        "quest_id",
        "workout_id",
        "workout_name",
        "required",
        "completed_sessions",
      ],
      questWeeks(records, range, today).flatMap((row) =>
        row.requirements.map((item) => [
          row.date,
          row.quest.id,
          item.workout_id,
          item.workout_name,
          item.required,
          item.completed,
        ]),
      ),
    ),
    "body_measurements.csv": csv(
      [
        "id",
        "timestamp",
        "local_date",
        "measurement_type",
        "value",
        "unit",
        "notes",
        "local_time",
        "timezone",
      ],
      records.measurements.map((row) => [
        row.id,
        row.timestamp,
        row.local_date,
        row.measurement_type,
        row.value,
        row.unit,
        row.notes,
        row.local_time,
        row.zone,
      ]),
    ),
    "manifest.json":
      JSON.stringify(
        {
          kind: "fitness_tracker_stats",
          formatVersion: 1,
          generatedAt,
          startLocalDate: range.start,
          endLocalDate: range.end,
          dateRangeInclusive: true,
          dateFormat:
            "ISO 8601. Log timestamps are UTC. Local dates are the saved calendar dates.",
          encoding:
            "UTF-8, CRLF CSV records with quoted text. Formula-like text is prefixed with an apostrophe.",
          units: {
            energy: "kcal",
            weight: "kg",
            length: "cm for body and km for activities",
            duration: "min",
            nutrients: "g",
            hydration: "mL",
            volume: "kg × repetitions",
          },
          caveats: [
            "Activity-adjusted intake is recorded food kcal minus known exercise kcal. It is not a true caloric deficit.",
            "A blank expenditure, distance or duration means unreported. Each completed session contributes one calorie estimate. Manual session totals replace exercise sums.",
            "Rollups include recorded dates. Weekly data includes only records inside the chosen range and uses Monday as the week start.",
            "Quest rows use currently saved Quest rules and include weeks with recorded data plus the current week when selected.",
            "Logged recipe totals appear once in food_logs.csv. Ingredient rows are their breakdown.",
            "This export is for analysis. Use the app’s full backup to restore data.",
          ],
        },
        null,
        2,
      ) + "\n",
  };
}

export function statsZip(
  records: Records,
  range: Range,
  today: string,
  now: Date,
) {
  const files = exportFiles(records, range, today, now.toISOString());
  return zipSync(
    Object.fromEntries(
      Object.entries(files).map(([name, contents]) => [
        name,
        strToU8(contents),
      ]),
    ),
    { level: 1, mtime: now },
  );
}
