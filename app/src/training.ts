import type { SQLiteDatabase as DB } from "expo-sqlite";
import type { Stamp } from "./food";
export const labels = {
  sets: "Sets",
  reps: "Reps",
  load_kg: "Load (kg)",
  duration_min: "Minutes",
  distance_km: "Distance (km)",
  count: "Count",
  score: "Score",
  estimated_kcal: "Estimated kcal",
  incline_percent: "Incline (%)",
};
export type Metric = keyof typeof labels;
export const metrics = Object.keys(labels) as Metric[];
export const presets: Record<string, Metric[]> = {
  Strength: ["sets", "reps", "load_kg"],
  Cardio: ["distance_km", "duration_min", "estimated_kcal"],
  Custom: ["count"],
};
export type Inputs = Partial<Record<Metric, string>>;
export type Numbers = Partial<Record<Metric, number>>;
export type Exercise = {
  id: string;
  name: string;
  category: string;
  tags: string;
  description: string;
  url: string;
  metrics: Metric[];
  targets: Inputs;
};
export type Template = { id: string; name: string; items: Exercise[] };
export type Entry = {
  exercise: Exercise;
  skipped: boolean;
  values: Numbers;
  sets: Numbers[];
};
export type Training = Stamp & {
  id: string;
  name: string;
  kind: "Workout" | "Activity";
  template_id: string | null;
  source_workout_id: string | null;
  notes: string;
  kcal_override: number | null;
  kcal: number | null;
  entries: Entry[];
};
export type Draft = {
  exercise: Exercise;
  skipped: boolean;
  values: Inputs;
  sets: Inputs[];
};
export function amount(raw: string | undefined, k: Metric) {
  if (!raw?.trim()) return undefined;
  const val = Number(raw.trim().replace(",", "."));
  if (
    !/^\d+(?:[.,]\d+)?$/.test(raw.trim()) ||
    !Number.isFinite(val) ||
    val > 1e9 ||
    (["sets", "reps", "count"].includes(k) && !Number.isInteger(val))
  )
    throw Error(
      "Check " + labels[k] + ". Use non-negative numbers and whole counts.",
    );
  return val;
}
export function targetsFor(keys: Metric[], input: Inputs) {
  const result: Inputs = {};
  for (const key of keys) {
    const text = input[key]?.trim();
    if (!text) continue;
    if (key === "reps" && /^\d+\s*[-–]\s*\d+$/.test(text)) {
      const [lo, hi] = text.split(/[-–]/);
      if (amount(lo, key)! > amount(hi, key)!)
        throw Error("Enter the lower rep target first.");
    } else amount(text, key);
    result[key] = text;
  }
  return result;
}
export function describe(e: Exercise) {
  return (
    e.metrics
      .filter((k) => e.targets[k])
      .map((k) => labels[k] + " " + e.targets[k])
      .join(" · ") || "No targets"
  );
}
export function exercises(db: DB) {
  return db
    .getAllSync<
      Omit<Exercise, "metrics" | "targets"> & {
        metrics: string;
        targets: string;
      }
    >("SELECT * FROM exercises ORDER BY name COLLATE NOCASE")
    .map(
      (r): Exercise => ({
        ...r,
        metrics: JSON.parse(r.metrics),
        targets: JSON.parse(r.targets),
      }),
    );
}
export function storeExercise(db: DB, e: Exercise) {
  if (
    !e.name.trim() ||
    !e.metrics.length ||
    e.metrics.some((k) => !metrics.includes(k))
  )
    throw Error("Enter a name and select at least one metric.");
  if (e.url && !/^https?:\/\/[^\s/]+(?:\/\S*)?$/i.test(e.url))
    throw Error("Use an http or https reference link.");
  const targets = targetsFor(e.metrics, e.targets);
  db.runSync(
    `INSERT INTO exercises VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,category=excluded.category,tags=excluded.tags,description=excluded.description,url=excluded.url,metrics=excluded.metrics,targets=excluded.targets`,
    e.id,
    e.name.trim(),
    e.category,
    e.tags.trim(),
    e.description,
    e.url,
    JSON.stringify(e.metrics),
    JSON.stringify(targets),
  );
}
export function deleteExercise(db: DB, id: string) {
  if (db.getFirstSync("SELECT 1 FROM workout_items WHERE exercise_id=?", id))
    throw Error("Remove this exercise from its Workouts first.");
  db.runSync("DELETE FROM exercises WHERE id=?", id);
}
export function templates(db: DB, library = exercises(db)) {
  const lookup = new Map(library.map((e) => [e.id, e]));
  const plans = db.getAllSync<{ name: string; id: string }>(
    "SELECT id,name FROM workouts ORDER BY name COLLATE NOCASE",
  );
  const groups = new Map<string, Exercise[]>();
  for (const row of db.getAllSync<{
    workout_id: string;
    exercise_id: string;
    targets: string;
  }>("SELECT * FROM workout_items ORDER BY workout_id,position")) {
    const e = lookup.get(row.exercise_id)!;
    const list = groups.get(row.workout_id) ?? [];
    list.push({
      ...e,
      targets: targetsFor(e.metrics, JSON.parse(row.targets)),
    });
    groups.set(row.workout_id, list);
  }
  return plans.map((p) => ({ ...p, items: groups.get(p.id) ?? [] }));
}
export function storeTemplate(db: DB, t: Template) {
  if (!t.name.trim() || !t.items.length)
    throw Error("Name your Workout and add at least one exercise.");
  db.withTransactionSync(() => {
    db.runSync(
      "INSERT INTO workouts VALUES(?,'default',?) ON CONFLICT(id) DO UPDATE SET name=excluded.name",
      t.id,
      t.name.trim(),
    );
    db.runSync("DELETE FROM workout_items WHERE workout_id=?", t.id);
    t.items.forEach((e, i) =>
      db.runSync(
        "INSERT INTO workout_items VALUES(?,?,?,?)",
        t.id,
        i,
        e.id,
        JSON.stringify(targetsFor(e.metrics, e.targets)),
      ),
    );
  });
}
export function perSet(e: Exercise) {
  return e.metrics.filter(
    (k) => e.metrics.includes("sets") && (k === "reps" || k === "load_kg"),
  );
}
export function singleFields(e: Exercise) {
  const rows = perSet(e);
  return e.metrics.filter(
    (k) => !rows.length || (k !== "sets" && !rows.includes(k)),
  );
}
function strings(n: Numbers): Inputs {
  return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, String(v)]));
}
export function draft(e: Exercise, old?: Entry): Draft {
  return {
    exercise: e,
    skipped: old?.skipped ?? false,
    values: strings(old?.values ?? {}),
    sets: old?.sets.length
      ? old.sets.map(strings)
      : perSet(e).length
        ? Array.from(
            { length: Math.min(20, Number(e.targets.sets) || 1) },
            () => ({}),
          )
        : [],
  };
}
function numbers(keys: Metric[], values: Inputs) {
  const out: Numbers = {};
  for (const k of keys) {
    const v = amount(values[k], k);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
export function actual(d: Draft): Entry {
  const exercise = d.exercise;
  if (d.skipped) return { exercise, skipped: true, values: {}, sets: [] };
  const fields = perSet(exercise);
  const values = numbers(singleFields(exercise), d.values);
  const sets = fields.length
    ? d.sets
        .map((row) => numbers(fields, row))
        .filter((row) => Object.keys(row).length)
    : [];
  if (fields.length && !sets.length)
    throw Error("Enter at least one set for " + exercise.name + " or skip it.");
  if (sets.length) values.sets = sets.length;
  if (!Object.keys(values).length)
    throw Error("Enter actual values for " + exercise.name + " or skip it.");
  return { exercise, skipped: false, values, sets };
}
export function expenditure(entries: Entry[], override: number | null) {
  if (override !== null) return override;
  const known = entries.flatMap((e) =>
    e.skipped || e.values.estimated_kcal === undefined
      ? []
      : [e.values.estimated_kcal],
  );
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
}
export function volume(sets: Numbers[]) {
  const known = sets.filter(
    (s) => s.reps !== undefined && s.load_kg !== undefined,
  );
  return known.length
    ? known.reduce((sum, s) => sum + s.reps! * s.load_kg!, 0)
    : null;
}
export function storeTraining(
  db: DB,
  header: Omit<Training, "entries" | "kcal" | "source_workout_id">,
  drafts: Draft[],
) {
  const entries = drafts.map(actual);
  if (!entries.some((e) => !e.skipped))
    throw Error("Complete at least one exercise.");
  if (header.kind === "Activity" && entries.length !== 1)
    throw Error("Choose one activity.");
  const kcal = expenditure(entries, header.kcal_override);
  db.runSync(
    `INSERT INTO training_logs(id,kind,template_id,name,local_date,local_time,timestamp,zone,notes,kcal_override,kcal,entries,source_workout_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET local_date=excluded.local_date,local_time=excluded.local_time,timestamp=excluded.timestamp,zone=excluded.zone,notes=excluded.notes,kcal_override=excluded.kcal_override,kcal=excluded.kcal,entries=excluded.entries`,
    header.id,
    header.kind,
    header.template_id,
    header.name,
    header.local_date,
    header.local_time,
    header.timestamp,
    header.zone,
    header.notes,
    header.kcal_override,
    kcal,
    JSON.stringify(entries),
    header.template_id,
  );
}
export function history(
  db: DB,
  filter: {
    day?: string;
    id?: string;
    limit?: number;
    week?: { start: string; end: string };
  } = {},
): Training[] {
  const clause = filter.id
    ? " WHERE id=?"
    : filter.day
      ? " WHERE local_date=?"
      : filter.week
        ? " WHERE local_date>=? AND local_date<?"
        : "";
  return db
    .getAllSync<
      Omit<Training, "entries"> & { entries: string }
    >("SELECT * FROM training_logs" + clause + " ORDER BY local_date DESC,local_time DESC,rowid DESC LIMIT ?", ...(filter.id ? [filter.id] : filter.day ? [filter.day] : filter.week ? [filter.week.start, filter.week.end] : []), filter.limit ?? -1)
    .map((row) => ({ ...row, entries: JSON.parse(row.entries) }));
}
export function activityTotals(db: DB, day: string) {
  return db.getFirstSync<{ kcal: number | null; n: number; known: number }>(
    "SELECT SUM(kcal) kcal,COUNT(*) n,COUNT(kcal) known FROM training_logs WHERE local_date=?",
    day,
  )!;
}

export const walking: Exercise = {
  id: "builtin-walking",
  name: "Walking",
  category: "Cardio",
  tags: "Walking",
  description: "",
  url: "",
  metrics: ["distance_km", "duration_min", "estimated_kcal"],
  targets: {},
};

export const running: Exercise = {
  ...walking,
  id: "builtin-running",
  name: "Running",
  tags: "Running",
};
export const inclineWalking: Exercise = {
  ...walking,
  id: "builtin-incline-walking",
  name: "Incline walking",
  tags: "Walking, Incline",
  metrics: [...walking.metrics, "incline_percent"],
};

export function standaloneActivities(library: Exercise[]) {
  const quick = [walking, running, inclineWalking].map(
    (preset) =>
      library.find(
        (activity) =>
          activity.name.trim().toLowerCase() === preset.name.toLowerCase(),
      ) ?? preset,
  );
  const pinned = new Set(quick.map((activity) => activity.id));
  return [...quick, ...library.filter((activity) => !pinned.has(activity.id))];
}

export function previousWorkout(
  db: DB,
  templateId: string,
  day: string,
  time: string,
) {
  return db.getFirstSync<{ entries: string; local_date: string }>(
    `SELECT entries, local_date FROM training_logs
     WHERE kind='Workout' AND source_workout_id=? AND (local_date,local_time)<= (?,?)
     ORDER BY local_date DESC,local_time DESC,rowid DESC LIMIT 1`,
    templateId,
    day,
    time,
  );
}

export function matchingPreviousSets(exercises: Exercise[], entries: Entry[]) {
  const byExercise = new Map<string, Entry[]>();
  for (const entry of entries) {
    const group = byExercise.get(entry.exercise.id) ?? [];
    group.push(entry);
    byExercise.set(entry.exercise.id, group);
  }
  return exercises.map((exercise) => {
    const source = byExercise.get(exercise.id)?.shift();
    if (!source || source.skipped) return [];
    const fields = perSet(exercise);
    return source.sets
      .map((row) =>
        Object.fromEntries(
          fields.flatMap((key) =>
            row[key] === undefined ? [] : [[key, String(row[key])]],
          ),
        ),
      )
      .filter((row) => Object.keys(row).length);
  });
}

export function hasSetValues(row: Inputs) {
  return Object.values(row).some((value) => value?.trim());
}

export function duplicateSet(sets: Inputs[], index: number): Inputs[] {
  if (!sets[index] || !hasSetValues(sets[index])) return sets;
  return [
    ...sets.slice(0, index + 1),
    { ...sets[index] },
    ...sets.slice(index + 1),
  ];
}
