import { validIngredients, recipeTotals } from "./recipes.ts";
import { keys as nutrientKeys } from "./food.ts";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import { schemaVersion } from "./database.ts";
import { isIsoDay } from "./domain.ts";
import {
  expenditure,
  metrics,
  targetsFor,
  type Entry,
  type Metric,
} from "./training.ts";
import { measurementTypes } from "./measurements.ts";
import { questMetrics } from "./planning.ts";

export const backupMaxBytes = 32 * 1024 * 1024;
const maxRows = 250_000;
const kind = "fitness_tracker_backup";
type Scalar = string | number | null;
type Row = Record<string, Scalar>;
type Rule = (value: unknown) => boolean;

const integer =
  (min: number, max: number): Rule =>
  (value) =>
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= min &&
    value <= max;
const number =
  (min: number, max = 1e9): Rule =>
  (value) =>
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max;
const positive: Rule = (value) => number(Number.MIN_VALUE)(value);
const text =
  (max: number, required = false): Rule =>
  (value) =>
    typeof value === "string" &&
    value.length <= max &&
    !value.includes("\0") &&
    (!required || !!value.trim());
const oneOf =
  (...values: Scalar[]): Rule =>
  (value) =>
    values.includes(value as Scalar);
const nullable =
  (rule: Rule): Rule =>
  (value) =>
    value === null || rule(value);
const identifier = text(512, true);
const name = text(512, true);
const note = text(4096);
const flag = integer(0, 1);
const date: Rule = (value) => typeof value === "string" && isIsoDay(value);
const time: Rule = (value) =>
  typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const timestamp: Rule = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)
  )
    return false;
  const instant = new Date(value);
  return Number.isFinite(+instant) && instant.toISOString() === value;
};
const unit = oneOf("g", "ml", "serving");
const amounts = {
  kcal: number(0),
  protein: number(0),
  carbs: number(0),
  fat: number(0),
};
const when = {
  local_date: date,
  local_time: time,
  timestamp,
  zone: text(100, true),
};
const singleton = oneOf(1);
const encoded = text(2_000_000, true);

// Table order follows foreign-key dependencies. Rules also provide the only
// column identifiers used when writing rows. The file supplies values only.
const fields = {
  app_settings: {
    id: singleton,
    calories: nullable(number(Number.MIN_VALUE, Number.MAX_VALUE)),
    protein: nullable(number(Number.MIN_VALUE, Number.MAX_VALUE)),
  },
  programs: { id: oneOf("default"), name },
  reminder_settings: {
    id: singleton,
    workouts: flag,
    weekly: flag,
    weekly_time: time,
    calories: flag,
    threshold: integer(1, 100),
  },
  calorie_alert_days: { local_date: date },
  food_definitions: {
    id: identifier,
    name,
    basis: positive,
    unit,
    ...amounts,
    source: oneOf("bundled", "custom", "imported"),
    brand: text(512),
    notes: note,
    import_version: nullable(oneOf(1)),
  },
  food_logs: {
    id: identifier,
    food_id: nullable(identifier),
    name,
    source: oneOf("bundled", "custom", "imported", "manual", "recipe"),
    quantity: positive,
    unit,
    ...amounts,
    meal: oneOf("", "Breakfast", "Lunch", "Dinner", "Snack", "Other"),
    notes: note,
    ...when,
  },
  supplement_logs: {
    id: identifier,
    kind: oneOf("Creatine", "Whey"),
    dose: positive,
    linked_id: nullable(identifier),
    notes: note,
    ...when,
  },
  exercises: {
    id: identifier,
    name,
    category: oneOf("Strength", "Cardio", "Custom"),
    tags: text(512),
    description: note,
    url: note,
    metrics: encoded,
    targets: encoded,
  },
  workouts: { id: identifier, program_id: oneOf("default"), name },
  workout_items: {
    workout_id: identifier,
    position: integer(0, 250_000),
    exercise_id: identifier,
    targets: encoded,
  },
  training_logs: {
    id: identifier,
    kind: oneOf("Workout", "Activity"),
    template_id: nullable(identifier),
    name,
    ...when,
    notes: note,
    kcal_override: nullable(number(0)),
    kcal: nullable(number(0, Number.MAX_VALUE)),
    entries: encoded,
    source_workout_id: nullable(identifier),
  },
  workout_plans: {
    id: identifier,
    workout_id: identifier,
    local_date: date,
    local_time: time,
    lead_minutes: integer(0, 10080),
    skipped: flag,
    completed_id: nullable(identifier),
  },
  quests: {
    id: identifier,
    name,
    metric: oneOf(...Object.keys(questMetrics)),
    filter_kind: oneOf("all", "category", "tag", "workout"),
    filter_value: text(512),
    target: positive,
  },
  quest_workout_requirements: {
    quest_id: identifier,
    workout_id: identifier,
    workout_name: name,
    required: integer(1, 1e9),
  },
  recipes: { id: identifier, name, servings: positive, ingredients: encoded },
  recipe_entries: {
    food_log_id: identifier,
    recipe_id: nullable(identifier),
    ingredients: encoded,
  },
  hydration_logs: { id: identifier, amount_ml: positive, notes: note, ...when },
  body_measurements: {
    id: identifier,
    measurement_type: oneOf(...measurementTypes),
    value: number(Number.MIN_VALUE, 10000),
    unit: oneOf("kg", "cm"),
    notes: note,
    ...when,
  },
} satisfies Record<string, Record<string, Rule>>;

type Table = keyof typeof fields;
type Tables = Record<Table, Row[]>;
export type Backup = {
  kind: typeof kind;
  formatVersion: 1;
  schemaVersion: number;
  appVersion: string;
  createdAt: string;
  tables: Tables;
};
const tables = Object.keys(fields) as Table[];
const keys: Partial<Record<Table, string[]>> = {
  calorie_alert_days: ["local_date"],
  recipe_entries: ["food_log_id"],
  workout_items: ["workout_id", "position"],
  quest_workout_requirements: ["quest_id", "workout_id"],
};
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const list = (value: unknown): value is unknown[] => Array.isArray(value);
function invalid(detail: string): never {
  throw Error("Invalid backup: " + detail + ".");
}
function validRow(value: unknown, rules: Record<string, Rule>) {
  return (
    record(value) &&
    Object.keys(value).length === Object.keys(rules).length &&
    Object.entries(rules).every(
      ([key, rule]) => Object.hasOwn(value, key) && rule(value[key]),
    )
  );
}
function parseField(raw: Scalar, field: string): unknown {
  try {
    return JSON.parse(String(raw));
  } catch {
    return invalid(field);
  }
}

function targetValues(value: unknown) {
  if (
    !record(value) ||
    Object.entries(value).some(
      ([key, target]) =>
        !metrics.includes(key as Metric) ||
        typeof target !== "string" ||
        !target.trim() ||
        target.length > 80,
    )
  )
    invalid("exercise targets");
  try {
    targetsFor(metrics, value as Partial<Record<Metric, string>>);
  } catch {
    invalid("exercise targets");
  }
}
function exerciseMetrics(value: unknown) {
  if (
    !list(value) ||
    !value.length ||
    new Set(value).size !== value.length ||
    value.some((metric) => !metrics.includes(metric as Metric))
  )
    invalid("exercise fields");
}
function validateNumbers(values: unknown, allowed: Metric[]) {
  if (
    !record(values) ||
    Object.entries(values).some(
      ([key, amount]) =>
        !allowed.includes(key as Metric) ||
        !number(0)(amount) ||
        (["sets", "reps", "count"].includes(key) && !integer(0, 1e9)(amount)),
    )
  )
    invalid("recorded exercise values");
}
function trainingEntries(raw: Scalar): Entry[] {
  const entries = parseField(raw, "training entries");
  if (!list(entries) || !entries.length || entries.length > 10_000)
    return invalid("training entries");
  for (const entry of entries) {
    if (
      !record(entry) ||
      Object.keys(entry).length !== 4 ||
      typeof entry.skipped !== "boolean" ||
      !list(entry.sets) ||
      entry.sets.length > 10_000 ||
      !record(entry.exercise)
    )
      invalid("training entry");
    const exercise = entry.exercise;
    if (
      Object.keys(exercise).length !== 8 ||
      !identifier(exercise.id) ||
      !name(exercise.name) ||
      !oneOf("Strength", "Cardio", "Custom")(exercise.category) ||
      !text(512)(exercise.tags) ||
      !note(exercise.description) ||
      !note(exercise.url)
    )
      invalid("saved exercise details");
    exerciseMetrics(exercise.metrics);
    targetValues(exercise.targets);
    validateNumbers(entry.values, exercise.metrics as Metric[]);
    const setFields = (exercise.metrics as Metric[]).filter(
      (key) => key === "reps" || key === "load_kg",
    );
    for (const set of entry.sets) validateNumbers(set, setFields);
    const values = entry.values as Record<string, unknown>;
    if (
      entry.skipped
        ? Object.keys(values).length || entry.sets.length
        : !Object.keys(values).length
    )
      invalid("skipped or empty workout entry");
    if (
      entry.sets.length &&
      (!(exercise.metrics as Metric[]).includes("sets") ||
        values.sets !== entry.sets.length ||
        entry.sets.some((set) => !Object.keys(set as object).length))
    )
      invalid("set count");
  }
  return entries as Entry[];
}

function validateRelations(data: Tables) {
  const maps = new Map<Table, Map<Scalar, Row>>();
  for (const table of tables) {
    const columns = keys[table] ?? ["id"];
    const seen = new Set<string>();
    const indexed = new Map<Scalar, Row>();
    for (const row of data[table]) {
      const key = JSON.stringify(columns.map((column) => row[column]));
      if (seen.has(key)) invalid("duplicate key in " + table);
      seen.add(key);
      if (columns.length === 1) indexed.set(row[columns[0]], row);
    }
    maps.set(table, indexed);
  }
  function ref(table: Table, id: Scalar) {
    return maps.get(table)?.get(id) ?? invalid("missing reference to " + table);
  }
  for (const table of [
    "programs",
    "app_settings",
    "reminder_settings",
  ] as const) {
    if (data[table].length !== 1) invalid("missing or duplicated " + table);
  }
  for (const row of data.food_definitions) {
    if (
      (row.unit === "serving" && row.basis !== 1) ||
      (row.source === "imported"
        ? row.import_version !== 1
        : row.import_version !== null)
    )
      invalid("food definition");
  }
  for (const row of data.food_logs)
    if (row.food_id !== null) ref("food_definitions", row.food_id);
  for (const row of data.recipes) {
    const ingredients = parseField(row.ingredients, "recipe ingredients");
    if (!validIngredients(ingredients)) invalid("recipe ingredients");
    const total = recipeTotals(ingredients);
    if (nutrientKeys.some((key) => !number(0)(total[key])))
      invalid("recipe totals");
  }
  for (const row of data.recipe_entries) {
    const food = ref("food_logs", row.food_log_id);
    if (
      food.source !== "recipe" ||
      food.unit !== "serving" ||
      food.food_id !== null
    )
      invalid("recipe food log");
    if (row.recipe_id !== null) ref("recipes", row.recipe_id);
    const ingredients = parseField(
      row.ingredients,
      "logged recipe ingredients",
    );
    if (!validIngredients(ingredients)) invalid("logged recipe ingredients");
    const total = recipeTotals(ingredients);
    if (nutrientKeys.some((key) => total[key] !== food[key]))
      invalid("logged recipe totals");
  }
  for (const row of data.food_logs)
    if (row.source === "recipe") ref("recipe_entries", row.id);
  const linked = new Set<Scalar>();
  for (const row of data.supplement_logs) {
    if (row.linked_id === null) continue;
    if (
      row.kind !== "Whey" ||
      linked.has(row.linked_id) ||
      ref("food_logs", row.linked_id).local_date !== row.local_date
    )
      invalid("linked supplement");
    linked.add(row.linked_id);
  }
  for (const row of data.exercises) {
    exerciseMetrics(parseField(row.metrics, "exercise fields"));
    targetValues(parseField(row.targets, "exercise targets"));
    if (row.url && !/^https?:\/\/[^\s/]+(?:\/\S*)?$/i.test(String(row.url)))
      invalid("exercise reference URL");
  }
  const workoutPositions = new Map<Scalar, number[]>();
  for (const row of data.workout_items) {
    ref("workouts", row.workout_id);
    ref("exercises", row.exercise_id);
    targetValues(parseField(row.targets, "Workout targets"));
    const positions = workoutPositions.get(row.workout_id) ?? [];
    positions.push(Number(row.position));
    workoutPositions.set(row.workout_id, positions);
  }
  for (const workout of data.workouts) {
    const positions = workoutPositions.get(workout.id);
    if (
      !positions?.length ||
      positions
        .sort((a, b) => a - b)
        .some((position, index) => position !== index)
    )
      invalid("Workout exercise order");
  }
  for (const row of data.training_logs) {
    if (row.template_id !== null) {
      ref("workouts", row.template_id);
      if (row.template_id !== row.source_workout_id)
        invalid("recorded Workout template");
    }
    const entries = trainingEntries(row.entries);
    if (
      !entries.some((entry) => !entry.skipped) ||
      (row.kind === "Activity" &&
        (row.source_workout_id !== null || entries.length !== 1)) ||
      expenditure(entries, row.kcal_override as number | null) !== row.kcal
    )
      invalid("training record");
  }
  const completed = new Set<Scalar>();
  for (const row of data.workout_plans) {
    ref("workouts", row.workout_id);
    if (row.completed_id === null) continue;
    const session = ref("training_logs", row.completed_id);
    if (
      row.skipped ||
      completed.has(row.completed_id) ||
      session.kind !== "Workout" ||
      session.source_workout_id !== row.workout_id
    )
      invalid("completed Workout plan");
    completed.add(row.completed_id);
  }
  const required = new Map<Scalar, number>();
  for (const row of data.quest_workout_requirements) {
    const quest = ref("quests", row.quest_id);
    if (quest.metric !== "workouts" || quest.filter_kind !== "workout")
      invalid("specific Workout Quest");
    required.set(
      row.quest_id,
      (required.get(row.quest_id) ?? 0) + Number(row.required),
    );
  }
  for (const row of data.quests) {
    if (
      (row.filter_kind !== "all" && !String(row.filter_value).trim()) ||
      ((row.metric === "workouts" || row.metric === "activities") &&
        !Number.isInteger(row.target)) ||
      (required.has(row.id) && required.get(row.id) !== row.target)
    )
      invalid("Quest goal");
  }
  for (const row of data.body_measurements)
    if (row.unit !== (row.measurement_type === "Weight" ? "kg" : "cm"))
      invalid("measurement unit");
}

export function readBackup(raw: string): Backup {
  if (!raw || raw.length > backupMaxBytes)
    throw Error("Choose a nonempty backup up to 32 MiB.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return invalid("unreadable JSON");
  }
  if (
    !record(parsed) ||
    parsed.kind !== kind ||
    parsed.formatVersion !== 1 ||
    (parsed.schemaVersion !== schemaVersion && parsed.schemaVersion !== 6) ||
    !timestamp(parsed.createdAt) ||
    !text(80, true)(parsed.appVersion)
  )
    throw Error(
      "Choose a Fitness Tracker backup from a supported database version.",
    );
  const addedTables: Table[] = ["recipes", "recipe_entries", "hydration_logs"];
  const sourceTables =
    parsed.schemaVersion === 6
      ? tables.filter((table) => !addedTables.includes(table))
      : tables;
  if (
    !record(parsed.tables) ||
    Object.keys(parsed.tables).length !== sourceTables.length
  )
    return invalid("table list");
  const normalized = {} as Tables;
  let rows = 0;
  for (const table of tables) {
    const values = sourceTables.includes(table) ? parsed.tables[table] : [];
    if (!list(values)) return invalid("missing table " + table);
    rows += values.length;
    if (rows > maxRows) return invalid("too many rows");
    if (values.some((row) => !validRow(row, fields[table])))
      return invalid("rows in " + table);
    normalized[table] = values as Row[];
  }
  validateRelations(normalized);
  return { ...(parsed as Backup), tables: normalized };
}

export function snapshotBackup(db: DB, appVersion: string, now: Date) {
  const data = {} as Tables;
  db.withTransactionSync(() => {
    for (const table of tables)
      data[table] = db.getAllSync<Row>(
        "SELECT * FROM " + table + " ORDER BY rowid",
      );
  });
  return {
    kind,
    formatVersion: 1,
    schemaVersion,
    appVersion,
    createdAt: now.toISOString(),
    tables: data,
  } satisfies Backup;
}

export function replaceFromBackup(db: DB, backup: Backup) {
  db.withTransactionSync(() => {
    for (const table of [...tables].reverse())
      db.runSync("DELETE FROM " + table);
    for (const table of tables) {
      const columns = Object.keys(fields[table]);
      const sql =
        "INSERT INTO " +
        table +
        " (" +
        columns.join(",") +
        ") VALUES (" +
        columns.map(() => "?").join(",") +
        ")";
      for (const row of backup.tables[table])
        db.runSync(sql, ...columns.map((column) => row[column]));
    }
    if (db.getFirstSync("PRAGMA foreign_key_check")) invalid("foreign keys");
  });
}
