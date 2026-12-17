import type { Hydration } from "./hydration";
import type { RecipeEntry } from "./recipes";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import { localKey, monday, parseDisplayDate, shift } from "./domain.ts";
import type { Dose, Log } from "./food";
import type { Measurement } from "./measurements";
import {
  quests,
  questMetrics,
  questProgress,
  requiredWorkoutProgress,
  type Quest,
} from "./planning.ts";
import { volume, type Entry, type Training } from "./training.ts";

export const rangeNames = [
  "Last 7 days",
  "Last 30 days",
  "This week",
  "Last 12 weeks",
  "All time",
  "Custom",
] as const;
export type RangeName = (typeof rangeNames)[number];
export type Range = { start: string; end: string };
export const atNoon = (day: string) => new Date(day + "T12:00:00");

export function dateRange(
  db: DB,
  choice: RangeName,
  now: Date,
  from = "",
  to = "",
): Range {
  const today = localKey(now);
  if (choice === "Custom") {
    const start = parseDisplayDate(from);
    const end = parseDisplayDate(to);
    if (!start || !end || start > end)
      throw Error("Enter a valid start and end date (DD-MM-YYYY).");
    return { start, end };
  }
  if (choice === "All time") {
    const bounds = db.getFirstSync<{
      start: string | null;
      end: string | null;
    }>(`
      SELECT MIN(first) start, MAX(last) end FROM (
        SELECT MIN(local_date) first, MAX(local_date) last FROM food_logs
        UNION ALL SELECT MIN(local_date), MAX(local_date) FROM supplement_logs
        UNION ALL SELECT MIN(local_date), MAX(local_date) FROM training_logs
        UNION ALL SELECT MIN(local_date), MAX(local_date) FROM body_measurements
        UNION ALL SELECT MIN(local_date), MAX(local_date) FROM hydration_logs
      )
    `)!;
    return { start: bounds.start ?? today, end: bounds.end ?? today };
  }
  const starts = {
    "Last 7 days": shift(now, -6),
    "Last 30 days": shift(now, -29),
    "This week": monday(now),
    "Last 12 weeks": shift(monday(now), -77),
  };
  return { start: localKey(starts[choice]), end: today };
}

export type Records = {
  food: Log[];
  supplements: Dose[];
  training: Training[];
  measurements: Measurement[];
  hydration: Hydration[];
  recipeEntries: RecipeEntry[];
  quests: Quest[];
};
export function recordedBetween(db: DB, range: Range): Records {
  function read<T>(
    table:
      | "food_logs"
      | "supplement_logs"
      | "training_logs"
      | "body_measurements"
      | "hydration_logs",
  ) {
    return db.getAllSync<T>(
      "SELECT * FROM " +
        table +
        " WHERE local_date BETWEEN ? AND ? ORDER BY local_date,local_time,id",
      range.start,
      range.end,
    );
  }
  return {
    food: read<Log>("food_logs"),
    supplements: read<Dose>("supplement_logs"),
    training: read<Omit<Training, "entries"> & { entries: string }>(
      "training_logs",
    ).map((log) => ({ ...log, entries: JSON.parse(log.entries) as Entry[] })),
    measurements: read<Measurement>("body_measurements"),
    hydration: read<Hydration>("hydration_logs"),
    recipeEntries: db
      .getAllSync<Omit<RecipeEntry, "ingredients"> & { ingredients: string }>(
        `SELECT r.* FROM recipe_entries r JOIN food_logs f ON f.id=r.food_log_id
       WHERE f.local_date BETWEEN ? AND ? ORDER BY f.local_date,f.local_time,f.id`,
        range.start,
        range.end,
      )
      .map((row) => ({ ...row, ingredients: JSON.parse(row.ingredients) })),
    quests: quests(db),
  };
}

export type Summary = {
  date: string;
  food_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  food_count: number;
  hydration_ml: number;
  logged_exercise_kcal: number | null;
  exercise_estimate_count: number;
  activity_adjusted_intake_kcal: number;
  workout_count: number;
  activity_count: number;
  distance_km: number | null;
  duration_min: number | null;
};
export const weekStart = (day: string) => localKey(monday(atNoon(day)));
function emptyDay(date: string): Summary {
  return {
    date,
    food_kcal: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    food_count: 0,
    hydration_ml: 0,
    logged_exercise_kcal: null,
    exercise_estimate_count: 0,
    activity_adjusted_intake_kcal: 0,
    workout_count: 0,
    activity_count: 0,
    distance_km: null,
    duration_min: null,
  };
}

const sumKnown = (total: number | null, value: number | null | undefined) =>
  value === null || value === undefined ? total : (total ?? 0) + value;

export function dailySummary(records: Records) {
  const days = new Map<string, Summary>();
  const get = (key: string) => {
    let summary = days.get(key);
    if (!summary) {
      summary = emptyDay(key);
      days.set(key, summary);
    }
    return summary;
  };
  for (const item of [...records.supplements, ...records.measurements])
    get(item.local_date);
  for (const drink of records.hydration)
    get(drink.local_date).hydration_ml += drink.amount_ml;
  for (const food of records.food) {
    const day = get(food.local_date);
    day.food_count++;
    day.food_kcal += food.kcal;
    day.protein_g += food.protein;
    day.carbs_g += food.carbs;
    day.fat_g += food.fat;
  }
  for (const log of records.training) {
    const day = get(log.local_date);
    if (log.kind === "Workout") day.workout_count++;
    else day.activity_count++;
    if (log.kcal !== null) day.exercise_estimate_count++;
    day.logged_exercise_kcal = sumKnown(day.logged_exercise_kcal, log.kcal);
    for (const entry of log.entries) {
      if (entry.skipped) continue;
      day.distance_km = sumKnown(day.distance_km, entry.values.distance_km);
      day.duration_min = sumKnown(day.duration_min, entry.values.duration_min);
    }
  }
  return [...days.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => ({
      ...day,
      activity_adjusted_intake_kcal:
        day.food_kcal - (day.logged_exercise_kcal ?? 0),
    }));
}

export function weeklySummary(days: Summary[]) {
  const weekly = new Map<string, Summary>();
  for (const day of days) {
    const week = weekStart(day.date);
    const total = weekly.get(week) ?? emptyDay(week);
    for (const field of [
      "food_kcal",
      "protein_g",
      "carbs_g",
      "fat_g",
      "food_count",
      "hydration_ml",
      "exercise_estimate_count",
      "activity_adjusted_intake_kcal",
      "workout_count",
      "activity_count",
    ] as const)
      total[field] += day[field];
    for (const field of [
      "logged_exercise_kcal",
      "distance_km",
      "duration_min",
    ] as const)
      total[field] = sumKnown(total[field], day[field]);
    weekly.set(week, total);
  }
  return [...weekly.values()];
}

export function strengthSeries(training: Training[], exerciseId: string) {
  const days = new Map<
    string,
    {
      date: string;
      load: number | null;
      reps: number | null;
      volume: number | null;
    }
  >();
  for (const log of training) {
    for (const entry of log.entries) {
      if (entry.skipped || entry.exercise.id !== exerciseId) continue;
      const day = days.get(log.local_date) ?? {
        date: log.local_date,
        load: null,
        reps: null,
        volume: null,
      };
      const observations = entry.sets.length ? entry.sets : [entry.values];
      for (const observation of observations) {
        if (observation.load_kg !== undefined)
          day.load = Math.max(day.load ?? 0, observation.load_kg);
        day.reps = sumKnown(day.reps, observation.reps);
      }
      day.volume = sumKnown(day.volume, volume(observations));
      days.set(log.local_date, day);
    }
  }
  return [...days.values()];
}

export function questWeeks(records: Records, range: Range, today: string) {
  const weeks = new Map<string, Training[]>();
  for (const day of dailySummary(records)) weeks.set(weekStart(day.date), []);
  if (range.start <= today && today <= range.end) {
    const current = weekStart(today);
    if (!weeks.has(current)) weeks.set(current, []);
  }
  for (const log of records.training)
    weeks.get(weekStart(log.local_date))!.push(log);
  return [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([date, logs]) =>
      records.quests.map((quest) => {
        const actual = questProgress(quest, logs);
        return {
          date,
          quest,
          actual,
          unit: questMetrics[quest.metric][1],
          completed: actual >= quest.target,
          requirements: requiredWorkoutProgress(quest.requirements ?? [], logs),
        };
      }),
    );
}
