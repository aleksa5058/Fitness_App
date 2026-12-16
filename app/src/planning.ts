import type { SQLiteDatabase as DB } from "expo-sqlite";
import type { Training } from "./training";

export type Plan = {
  id: string;
  workout_id: string;
  name: string;
  local_date: string;
  local_time: string;
  lead_minutes: number;
  skipped: 0 | 1;
  completed_id: string | null;
};

export function plans(db: DB, day?: string) {
  const query =
    "SELECT p.*,w.name FROM workout_plans p JOIN workouts w ON w.id=p.workout_id";
  return db.getAllSync<Plan>(
    query +
      (day ? " WHERE p.local_date=?" : "") +
      " ORDER BY p.local_date,p.local_time,p.id",
    ...(day ? [day] : []),
  );
}

export function savePlan(db: DB, plan: Omit<Plan, "name" | "completed_id">) {
  const { id, workout_id, local_date, local_time, lead_minutes, skipped } =
    plan;
  if (
    !Number.isInteger(lead_minutes) ||
    lead_minutes < 0 ||
    lead_minutes > 10080
  ) {
    throw Error("Enter a reminder lead between 0 and 10,080 minutes.");
  }
  db.runSync(
    `INSERT INTO workout_plans(id,workout_id,local_date,local_time,lead_minutes,skipped) VALUES(?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET workout_id=excluded.workout_id,local_date=excluded.local_date,
     local_time=excluded.local_time,lead_minutes=excluded.lead_minutes,skipped=excluded.skipped
     WHERE workout_plans.completed_id IS NULL`,
    id,
    workout_id,
    local_date,
    local_time,
    lead_minutes,
    skipped,
  );
}

export function completePlan(
  db: DB,
  planId: string,
  logId: string,
  templateId: string | null,
  save: () => void,
) {
  db.withTransactionSync(() => {
    save();
    const result = db.runSync(
      "UPDATE workout_plans SET completed_id=? WHERE id=? AND workout_id=? AND skipped=0 AND completed_id IS NULL",
      logId,
      planId,
      templateId,
    );
    if (result.changes !== 1)
      throw Error("This plan is unavailable. Reopen it in Calendar.");
  });
}

export const questMetrics = {
  workouts: ["Workout count", "Workouts"],
  activities: ["Activity count", "activities"],
  distance_km: ["Distance", "km"],
  duration_min: ["Duration", "min"],
} as const;

export type WorkoutRequirement = {
  workout_id: string;
  workout_name: string;
  required: number;
};

export type Quest = {
  id: string;
  name: string;
  metric: keyof typeof questMetrics;
  filter_kind: "all" | "category" | "tag" | "workout";
  filter_value: string;
  target: number;
  requirements?: WorkoutRequirement[];
};

export function quests(db: DB, id?: string) {
  const rows = db.getAllSync<Quest>(
    "SELECT * FROM quests" +
      (id ? " WHERE id=?" : "") +
      " ORDER BY name COLLATE NOCASE",
    ...(id ? [id] : []),
  );
  const requirements = db.getAllSync<WorkoutRequirement & { quest_id: string }>(
    `SELECT r.quest_id,r.workout_id,COALESCE(w.name,r.workout_name) workout_name,r.required
     FROM quest_workout_requirements r LEFT JOIN workouts w ON w.id=r.workout_id
     ` +
      (id ? "WHERE r.quest_id=? " : "") +
      "ORDER BY workout_name COLLATE NOCASE",
    ...(id ? [id] : []),
  );
  const grouped = new Map<string, WorkoutRequirement[]>();
  for (const { quest_id, ...requirement } of requirements) {
    const group = grouped.get(quest_id) ?? [];
    group.push(requirement);
    grouped.set(quest_id, group);
  }
  return rows.map((quest) => ({
    ...quest,
    requirements: grouped.get(quest.id) ?? [],
  }));
}

export function saveQuest(db: DB, quest: Quest) {
  const { id, name, metric, filter_kind } = quest;
  const specific = metric === "workouts" && filter_kind === "workout";
  const requirements = specific ? (quest.requirements ?? []) : [];
  // Existing callers can still supply a single Workout filter and count.
  const value =
    filter_kind === "all"
      ? ""
      : (requirements[0]?.workout_id ?? quest.filter_value.trim());
  const target = requirements.length
    ? requirements.reduce((total, item) => total + item.required, 0)
    : quest.target;
  const ids = new Set(requirements.map((item) => item.workout_id));
  if (
    ids.size !== requirements.length ||
    requirements.some(
      (item) =>
        !item.workout_id ||
        !item.workout_name ||
        !Number.isSafeInteger(item.required) ||
        item.required < 1,
    )
  )
    throw Error(
      "Choose distinct Workouts and enter a positive whole count for each.",
    );
  if (!name.trim() || (filter_kind !== "all" && !value))
    throw Error("Enter a name and select what counts toward this Quest.");
  if (
    !Number.isFinite(target) ||
    target <= 0 ||
    target > 1e9 ||
    ((metric === "workouts" || metric === "activities") &&
      !Number.isInteger(target))
  ) {
    throw Error("Use a positive target and a whole number for counts.");
  }
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO quests VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,
       metric=excluded.metric,filter_kind=excluded.filter_kind,filter_value=excluded.filter_value,target=excluded.target`,
      id,
      name.trim(),
      metric,
      filter_kind,
      value,
      target,
    );
    db.runSync("DELETE FROM quest_workout_requirements WHERE quest_id=?", id);
    for (const item of requirements) {
      db.runSync(
        "INSERT INTO quest_workout_requirements VALUES(?,?,?,?)",
        id,
        item.workout_id,
        item.workout_name,
        item.required,
      );
    }
  });
}

export function requiredWorkoutProgress(
  requirements: WorkoutRequirement[],
  logs: Training[],
) {
  const completed = new Map<string, Set<string>>();
  for (const log of logs) {
    const id = log.source_workout_id ?? log.template_id;
    if (
      !id ||
      log.kind !== "Workout" ||
      !log.entries.some((entry) => !entry.skipped)
    )
      continue;
    const sessions = completed.get(id) ?? new Set<string>();
    sessions.add(log.id);
    completed.set(id, sessions);
  }
  return requirements.map((requirement) => ({
    ...requirement,
    completed: completed.get(requirement.workout_id)?.size ?? 0,
  }));
}

export function questProgress(quest: Quest, logs: Training[]) {
  if (quest.requirements?.length) {
    return requiredWorkoutProgress(quest.requirements, logs).reduce(
      (sum, item) => sum + Math.min(item.completed, item.required),
      0,
    );
  }
  const value = quest.filter_value.toLowerCase();
  const counted = new Set<string>();
  let progress = 0;
  for (const log of logs) {
    if (counted.has(log.id)) continue;
    counted.add(log.id);
    if (quest.metric === "workouts" && log.kind !== "Workout") continue;
    if (quest.metric === "activities" && log.kind !== "Activity") continue;
    if (
      quest.filter_kind === "workout" &&
      (log.source_workout_id ?? log.template_id) !== quest.filter_value
    )
      continue;
    const eligible = log.entries.filter(
      ({ skipped, exercise }) =>
        !skipped &&
        (quest.filter_kind !== "category" ||
          exercise.category.toLowerCase() === value) &&
        (quest.filter_kind !== "tag" ||
          exercise.tags
            .split(",")
            .some((tag) => tag.trim().toLowerCase() === value)),
    );
    if (quest.metric === "workouts" || quest.metric === "activities") {
      if (eligible.length) progress++;
    } else {
      const metric = quest.metric;
      for (const entry of eligible) progress += entry.values[metric] ?? 0;
    }
  }
  return progress;
}

export type ReminderSettings = {
  workouts: 0 | 1;
  weekly: 0 | 1;
  weekly_time: string;
  calories: 0 | 1;
  threshold: number;
};
export function reminderSettings(db: DB) {
  return db.getFirstSync<ReminderSettings>(
    "SELECT * FROM reminder_settings WHERE id=1",
  )!;
}

export function crossesThreshold(
  before: number,
  after: number,
  target: number,
  percent: number,
) {
  const threshold = (target * percent) / 100;
  return before < threshold && after >= threshold;
}
