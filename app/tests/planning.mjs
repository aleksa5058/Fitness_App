import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { migrate } from "../src/database.ts";
import { weekRange } from "../src/domain.ts";
import { stamp } from "../src/food.ts";
import {
  completePlan,
  crossesThreshold,
  plans,
  questProgress,
  quests,
  requiredWorkoutProgress,
  reminderSettings,
  savePlan,
  saveQuest,
} from "../src/planning.ts";
import {
  draft,
  history,
  storeExercise,
  storeTemplate,
  storeTraining,
} from "../src/training.ts";
import catalog from "../assets/foods.json" with { type: "json" };

process.env.TZ = "Europe/Belgrade";

const exercise = {
  id: "row",
  name: "Row",
  category: "Strength",
  tags: "Back, Pull",
  description: "",
  url: "",
  metrics: ["count", "distance_km", "duration_min"],
  targets: {},
};
const second = { ...exercise, id: "walk", category: "Cardio", tags: "Walking" };
const template = {
  id: "plan-template",
  name: "Test Workout",
  items: [exercise, second],
};
const row = { ...draft(exercise), values: { count: "3", duration_min: "2" } };
const walk = {
  ...draft(second),
  values: { distance_km: "5", duration_min: "30" },
};
const monday = "2026-12-14";
const sunday = "2026-12-20";
const nextMonday = "2026-12-21";

function open() {
  const connection = new DatabaseSync(":memory:");
  const db = {
    execSync: (sql) => connection.exec(sql),
    getFirstSync: (sql, ...args) => connection.prepare(sql).get(...args),
    getAllSync: (sql, ...args) => connection.prepare(sql).all(...args),
    runSync: (sql, ...args) => connection.prepare(sql).run(...args),
    close: () => connection.close(),
    withTransactionSync: (action) => {
      connection.exec("BEGIN");
      try {
        action();
        connection.exec("COMMIT");
      } catch (error) {
        connection.exec("ROLLBACK");
        throw error;
      }
    },
  };
  migrate(db, catalog.foods);
  storeExercise(db, exercise);
  storeExercise(db, second);
  storeTemplate(db, template);
  return db;
}

function header(id, day = monday, time = "00:00") {
  return {
    ...stamp(day, time),
    id,
    kind: "Workout",
    template_id: template.id,
    name: template.name,
    notes: "",
    kcal_override: null,
  };
}

function plan(id, day = monday, skipped = 0) {
  return {
    id,
    workout_id: template.id,
    local_date: day,
    local_time: "12:00",
    lead_minutes: 60,
    skipped,
  };
}

const quest = {
  id: "quest",
  name: "Strength this week",
  metric: "workouts",
  filter_kind: "category",
  filter_value: "Strength",
  target: 4,
};

test("plans contribute zero, two completions count once each, deletion removes one", (t) => {
  const db = open();
  t.after(() => db.close());
  for (let i = 1; i <= 4; i++) savePlan(db, plan("p" + i));
  saveQuest(db, quest);
  const week = weekRange(new Date(2026, 11, 16, 12));
  const progress = () => questProgress(quest, history(db, { week }));
  assert.equal(progress(), 0);
  assert.equal(plans(db, monday).length, 4);
  completePlan(db, "p1", "s1", template.id, () =>
    storeTraining(db, header("s1"), [row, row, walk]),
  );
  completePlan(db, "p2", "s2", template.id, () =>
    storeTraining(db, header("s2", sunday, "23:59"), [row, walk]),
  );
  assert.equal(progress(), 2);
  assert.throws(() =>
    completePlan(db, "p1", "extra", template.id, () =>
      storeTraining(db, header("extra"), [row]),
    ),
  );
  assert.equal(history(db).length, 2);
  db.runSync("DELETE FROM training_logs WHERE id='s2'");
  assert.equal(progress(), 1);
  assert.equal(
    plans(db, monday).find((item) => item.id === "p2").completed_id,
    null,
  );
});

test("local week boundaries and tag-matched totals use completed metrics", (t) => {
  const db = open();
  t.after(() => db.close());
  storeTraining(db, header("first"), [row, walk]);
  storeTraining(db, header("last", sunday, "23:59"), [
    row,
    { ...walk, skipped: true },
  ]);
  storeTraining(db, header("next", nextMonday), [row, walk]);
  const week = weekRange(new Date(2026, 11, 20, 23, 59));
  assert.deepEqual(week, { start: monday, end: nextMonday });
  assert.equal(history(db, { week }).length, 2);
  assert.equal(
    questProgress(
      {
        ...quest,
        metric: "distance_km",
        filter_kind: "tag",
        filter_value: "walking",
      },
      history(db, { week }),
    ),
    5,
  );
  assert.equal(
    questProgress(
      { ...quest, metric: "duration_min", filter_kind: "all" },
      history(db, { week }),
    ),
    34,
  );
  assert.equal(
    questProgress(
      { ...quest, metric: "activities", filter_kind: "all" },
      history(db, { week }),
    ),
    0,
  );
  db.runSync("DELETE FROM workouts WHERE id=?", template.id);
  assert.equal(
    questProgress(
      { ...quest, filter_kind: "workout", filter_value: template.id },
      history(db, { week }),
    ),
    2,
  );
});

test("skipping and rescheduling a plan and reminder defaults", (t) => {
  const db = open();
  t.after(() => db.close());
  assert.deepEqual(
    { ...reminderSettings(db) },
    {
      id: 1,
      workouts: 0,
      weekly: 0,
      weekly_time: "19:00",
      calories: 0,
      threshold: 90,
    },
  );
  savePlan(db, plan("skip", monday, 1));
  assert.throws(() =>
    completePlan(db, "skip", "s1", template.id, () =>
      storeTraining(db, header("s1"), [row]),
    ),
  );
  assert.equal(history(db).length, 0);
  savePlan(db, plan("skip", sunday, 0));
  assert.equal(plans(db, monday).length, 0);
  assert.equal(plans(db, sunday)[0].skipped, 0);
  assert.throws(() => savePlan(db, { ...plan("bad"), lead_minutes: -1 }));
  assert.equal(crossesThreshold(1799, 1800, 2000, 90), true);
  assert.equal(crossesThreshold(1800, 1850, 2000, 90), false);
  assert.equal(crossesThreshold(1800, 1700, 2000, 90), false);
});

test("specific Workout Quests require each named Workout, including after migration", (t) => {
  const db = open();
  t.after(() => db.close());

  // Recreate the schema 4 state around the Quest tables before migration.
  db.runSync(
    "INSERT INTO quests VALUES(?,?,?,?,?,?)",
    quest.id,
    quest.name,
    "workouts",
    "workout",
    template.id,
    4,
  );
  db.execSync(
    "DROP TABLE recipe_entries; DROP TABLE recipes; DROP TABLE hydration_logs; DROP TABLE body_measurements; DROP TABLE quest_workout_requirements; PRAGMA user_version=4;",
  );
  migrate(db, catalog.foods);
  assert.deepEqual(quests(db, quest.id)[0].requirements, [
    { workout_id: template.id, workout_name: template.name, required: 4 },
  ]);

  const other = { ...template, id: "second-template", name: "Second Workout" };
  storeTemplate(db, other);
  saveQuest(db, {
    ...quest,
    filter_kind: "workout",
    filter_value: "",
    target: 0,
    requirements: [
      { workout_id: template.id, workout_name: template.name, required: 2 },
      { workout_id: other.id, workout_name: other.name, required: 2 },
    ],
  });
  const saved = quests(db, quest.id)[0];
  assert.equal(saved.target, 4);
  for (let count = 1; count <= 4; count++)
    storeTraining(db, header("first-" + count), [row]);
  assert.equal(questProgress(saved, history(db)), 2);
  storeTraining(
    db,
    { ...header("second-1"), template_id: other.id, name: other.name },
    [walk],
  );
  assert.equal(questProgress(saved, history(db)), 3);
  assert.deepEqual(
    requiredWorkoutProgress(saved.requirements, history(db)).map(
      (item) => item.completed,
    ),
    [1, 4],
  );
  storeTraining(
    db,
    { ...header("second-2"), template_id: other.id, name: other.name },
    [walk],
  );
  assert.equal(questProgress(saved, history(db)), 4);
  db.runSync("DELETE FROM workouts WHERE id=?", other.id);
  assert.equal(questProgress(quests(db, quest.id)[0], history(db)), 4);
});
