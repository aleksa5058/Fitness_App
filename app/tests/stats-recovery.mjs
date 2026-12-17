import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { unzipSync, strFromU8 } from "fflate";
import { migrate } from "../src/database.ts";
import {
  backupMaxBytes,
  readBackup,
  replaceFromBackup,
  snapshotBackup,
} from "../src/backup.ts";
import { stamp, putLog, putDose } from "../src/food.ts";
import { saveMeasurement } from "../src/measurements.ts";
import { savePlan, saveQuest } from "../src/planning.ts";
import {
  dailySummary,
  dateRange,
  questWeeks,
  recordedBetween,
  strengthSeries,
  weeklySummary,
} from "../src/stats.ts";
import { csv, statsZip } from "../src/stats-export.ts";
import {
  draft,
  storeExercise,
  storeTemplate,
  storeTraining,
  walking,
} from "../src/training.ts";
import {
  getRecipes,
  getRecipeEntry,
  ingredientFromFood,
  saveRecipe,
  logRecipe,
  scaleIngredients,
} from "../src/recipes.ts";
import { saveHydration, hydrationTotal } from "../src/hydration.ts";
import {
  inclineWalking,
  running,
  standaloneActivities,
} from "../src/training.ts";
import catalog from "../assets/foods.json" with { type: "json" };

process.env.TZ = "Europe/Belgrade";
const now = new Date(2026, 11, 16, 15);
const today = "2026-12-16";
const when = stamp(today, "12:30");

function open() {
  const sql = new DatabaseSync(":memory:");
  const db = {
    execSync: (sqlText) => sql.exec(sqlText),
    getFirstSync: (query, ...args) => sql.prepare(query).get(...args),
    getAllSync: (query, ...args) => sql.prepare(query).all(...args),
    runSync: (query, ...args) => sql.prepare(query).run(...args),
    withTransactionSync: (action) => {
      sql.exec("BEGIN");
      try {
        action();
        sql.exec("COMMIT");
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
    close: () => sql.close(),
  };
  migrate(db, catalog.foods);
  return db;
}

function populate(db) {
  db.runSync("UPDATE app_settings SET calories=2400,protein=130");
  db.runSync(
    "UPDATE reminder_settings SET workouts=1,weekly=1,weekly_time='18:15',calories=1,threshold=85",
  );
  db.runSync("INSERT INTO calorie_alert_days VALUES(?)", today);
  const meal = {
    ...when,
    id: "meal",
    food_id: catalog.foods[0].id,
    name: "Piletina – M5",
    source: "bundled",
    quantity: 200,
    unit: "g",
    kcal: 330,
    protein: 62,
    carbs: 0,
    fat: 7,
    meal: "Lunch",
    notes: "=2+2",
  };
  putLog(db, meal);
  putLog(db, {
    ...meal,
    ...stamp("2026-11-16", "10:15"),
    id: "out",
    name: "Outside range",
    kcal: 77,
  });
  putDose(db, {
    ...when,
    id: "whey",
    kind: "Whey",
    dose: 30,
    notes: "",
    linked_id: "meal",
  });
  const row = {
    id: "fixture-row",
    name: "M5 Dumbbell row",
    category: "Strength",
    tags: "Back",
    description: "",
    url: "",
    metrics: ["sets", "reps", "load_kg", "count", "score", "estimated_kcal"],
    targets: { sets: "3", reps: "12" },
  };
  storeExercise(db, row);
  const plan = { id: "m5-workout", name: "M5 Upper Body", items: [row] };
  const other = { id: "m5-other", name: "M5 Second Workout", items: [row] };
  storeTemplate(db, plan);
  storeTemplate(db, other);
  const header = {
    ...when,
    id: "workout-log",
    kind: "Workout",
    name: plan.name,
    template_id: plan.id,
    notes: "Fixture",
    kcal_override: 150,
  };
  storeTraining(db, header, [
    {
      ...draft(row),
      sets: [8, 8, 10].map((load) => ({ reps: "12", load_kg: String(load) })),
      values: { count: "3", score: "9.25", estimated_kcal: "100" },
    },
  ]);
  storeTraining(
    db,
    {
      ...header,
      id: "walk-log",
      kind: "Activity",
      name: "M5 Walk",
      template_id: null,
      kcal_override: null,
    },
    [{ ...draft(walking), values: { distance_km: "5", duration_min: "50" } }],
  );
  savePlan(db, {
    id: "m5-plan",
    workout_id: other.id,
    local_date: "2026-12-18",
    local_time: "18:00",
    lead_minutes: 60,
    skipped: 0,
  });
  saveQuest(db, {
    id: "m5-quest",
    name: "Two named Workouts",
    metric: "workouts",
    filter_kind: "workout",
    filter_value: "",
    target: 0,
    requirements: [plan, other].map((workout) => ({
      workout_id: workout.id,
      workout_name: workout.name,
      required: 1,
    })),
  });
  saveMeasurement(db, {
    ...when,
    id: "m5-weight",
    measurement_type: "Weight",
    value: 78.5,
    unit: "kg",
    notes: "",
  });
}

test("charts use recorded exercise metrics and preserve unknown estimates", (t) => {
  const db = open();
  t.after(db.close);
  populate(db);
  assert.deepEqual(dateRange(db, "Last 30 days", now), {
    start: "2026-11-17",
    end: today,
  });
  assert.deepEqual(dateRange(db, "This week", now), {
    start: "2026-12-14",
    end: today,
  });
  assert.deepEqual(dateRange(db, "Last 12 weeks", now), {
    start: "2026-09-28",
    end: today,
  });
  assert.throws(() => dateRange(db, "Custom", now, "19-12-2026", "15-12-2026"));
  const range = dateRange(db, "Last 30 days", now);
  const records = recordedBetween(db, range);
  const [day] = dailySummary(records);
  assert.equal(day.food_kcal, 330);
  assert.equal(day.protein_g, 62);
  assert.equal(day.logged_exercise_kcal, 150);
  assert.equal(day.activity_adjusted_intake_kcal, 180);
  assert.equal(day.exercise_estimate_count, 1);
  assert.equal(day.distance_km, 5);
  assert.equal(day.duration_min, 50);
  assert.equal(day.workout_count + day.activity_count, 2);
  assert.equal(
    dailySummary({
      ...records,
      training: records.training.filter((row) => row.kind === "Activity"),
    })[0].logged_exercise_kcal,
    null,
  );
  assert.equal(weeklySummary([day])[0].date, "2026-12-14");
  assert.deepEqual(strengthSeries(records.training, "fixture-row"), [
    { date: today, load: 10, reps: 36, volume: 312 },
  ]);
  assert.equal(questWeeks(records, range, today)[0].actual, 1);
  assert.equal(records.measurements[0].value, 78.5);
});

test("ZIP and CSV contain the requested range, original sets, UTF-8 and formula protections", (t) => {
  const db = open();
  t.after(db.close);
  populate(db);
  const range = dateRange(db, "Last 30 days", now);
  const zip = unzipSync(
    statsZip(recordedBetween(db, range), range, today, now),
  );
  const body = (file) => strFromU8(zip[file]);
  const manifest = JSON.parse(body("manifest.json"));
  assert.equal(manifest.startLocalDate, "2026-11-17");
  assert.equal(manifest.endLocalDate, today);
  assert.equal(manifest.dateRangeInclusive, true);
  assert.match(body("food_logs.csv"), /Piletina – M5/);
  assert.match(body("food_logs.csv"), /"'=2\+2"/);
  assert.doesNotMatch(body("food_logs.csv"), /Outside range/);
  assert.match(body("exercise_metrics.csv"), /"score",9\.25,"points"/);
  assert.match(body("exercise_sets.csv"), /3,12,10/);
  assert.match(body("activity_logs.csv"), /5,50,,"Fixture"/);
  assert.match(body("body_measurements.csv"), /78\.5,"kg"/);
  assert.equal(
    csv(["note", "number"], [['hello, "world"\nagain', -2]]),
    'note,number\r\n"hello, ""world""\nagain",-2\r\n',
  );
});

test("backup round-trips all tables and rejects invalid linked records or versions", (t) => {
  const source = open(),
    target = open();
  t.after(source.close);
  t.after(target.close);
  populate(source);
  const backup = snapshotBackup(source, "1.0.0", now);
  const original = JSON.stringify(backup);
  assert.ok(original.length < backupMaxBytes);
  replaceFromBackup(target, readBackup(original));
  assert.deepEqual(snapshotBackup(target, "1.0.0", now).tables, backup.tables);
  target.runSync("UPDATE app_settings SET calories=1700");
  const wrong = JSON.parse(original);
  wrong.tables.supplement_logs[0].linked_id = "missing";
  assert.throws(() => readBackup(JSON.stringify(wrong)), /reference/);
  wrong.schemaVersion = 11;
  assert.throws(() => readBackup(JSON.stringify(wrong)), /database version/);
  assert.throws(() => readBackup("{broken"), /JSON/);
  assert.equal(
    target.getFirstSync("SELECT calories FROM app_settings").calories,
    1700,
  );
});

test("a failure after table deletion and partial inserts rolls back the restore", (t) => {
  const source = open(),
    target = open();
  t.after(source.close);
  t.after(target.close);
  populate(source);
  target.runSync("UPDATE app_settings SET calories=1550");
  const before = snapshotBackup(target, "1.0.0", now);
  const backup = readBackup(
    JSON.stringify(snapshotBackup(source, "1.0.0", now)),
  );
  const fail = {
    ...target,
    runSync: (query, ...parameters) => {
      if (query.startsWith("INSERT INTO training_logs"))
        throw Error("simulated restore failure");
      return target.runSync(query, ...parameters);
    },
  };
  assert.throws(() => replaceFromBackup(fail, backup), /simulated/);
  assert.deepEqual(snapshotBackup(target, "1.0.0", now).tables, before.tables);
});

export function makeBackupFixture() {
  const db = open();
  try {
    populate(db);
    const backup = snapshotBackup(db, "1.0.0", now);
    return JSON.stringify(backup);
  } finally {
    db.close();
  }
}

test("recipe servings and overrides save one meal and keep its ingredient snapshots", (t) => {
  const db = open();
  t.after(db.close);
  const chicken = db.getFirstSync(
    "SELECT * FROM food_definitions WHERE id=?",
    catalog.foods[0].id,
  );
  const milk = db.getFirstSync(
    "SELECT * FROM food_definitions WHERE unit='ml' ORDER BY id LIMIT 1",
  );
  const batch = [
    { ...ingredientFromFood(chicken), quantity: 400 },
    { ...ingredientFromFood(milk), quantity: 200 },
  ];
  saveRecipe(db, {
    id: "recipe",
    name: "Chicken bowl",
    servings: 4,
    ingredients: batch,
  });
  const base = scaleIngredients(getRecipes(db, "recipe")[0].ingredients, 1 / 4);
  const changed = scaleIngredients([{ ...base[0], quantity: 125 }, base[1]], 2);
  logRecipe(
    db,
    {
      ...when,
      id: "bowl",
      name: "Chicken bowl",
      quantity: 2,
      meal: "Lunch",
      notes: "",
    },
    "recipe",
    changed,
  );
  assert.equal(getRecipes(db, "recipe")[0].ingredients[0].quantity, 400);
  assert.equal(getRecipeEntry(db, "bowl").ingredients[0].quantity, 250);
  assert.equal(getRecipeEntry(db, "bowl").ingredients[1].quantity, 100);
  const range = dateRange(db, "Last 7 days", now);
  const day = dailySummary(recordedBetween(db, range))[0];
  assert.equal(day.food_count, 1);
  assert.equal(
    day.food_kcal,
    (chicken.kcal * 250) / chicken.basis + (milk.kcal * 100) / milk.basis,
  );
  db.runSync("DELETE FROM food_definitions WHERE id=?", chicken.id);
  db.runSync("DELETE FROM recipes WHERE id=?", "recipe");
  assert.equal(getRecipeEntry(db, "bowl").recipe_id, null);
  assert.equal(getRecipeEntry(db, "bowl").ingredients[0].quantity, 250);
  assert.equal(
    dailySummary(recordedBetween(db, range))[0].food_kcal,
    day.food_kcal,
  );
  db.runSync("DELETE FROM food_logs WHERE id=?", "bowl");
  assert.equal(getRecipeEntry(db, "bowl"), null);
});

test("hydration and standalone incline activity integrate with stats and backup upgrades", (t) => {
  const db = open(),
    restored = open();
  t.after(db.close);
  t.after(restored.close);
  populate(db);
  const first = { ...when, id: "first-drink", amount_ml: 250, notes: "Water" };
  saveHydration(db, first);
  saveHydration(db, { ...first, id: "second-drink", amount_ml: 500 });
  assert.equal(hydrationTotal(db, today), 750);
  saveHydration(db, { ...first, amount_ml: 300 });
  assert.equal(hydrationTotal(db, today), 800);
  const presets = standaloneActivities([]);
  assert.ok(presets.some((activity) => activity.id === running.id));
  assert.ok(presets.some((activity) => activity.id === inclineWalking.id));
  storeTraining(
    db,
    {
      ...when,
      id: "incline",
      kind: "Activity",
      name: inclineWalking.name,
      template_id: null,
      notes: "",
      kcal_override: null,
    },
    [
      {
        ...draft(inclineWalking),
        values: { incline_percent: "7.5", duration_min: "25" },
      },
    ],
  );
  const range = dateRange(db, "Last 30 days", now);
  const data = recordedBetween(db, range);
  assert.equal(
    data.training.find((row) => row.id === "incline").template_id,
    null,
  );
  assert.equal(dailySummary(data)[0].hydration_ml, 800);
  assert.equal(weeklySummary(dailySummary(data))[0].hydration_ml, 800);
  const exported = unzipSync(statsZip(data, range, today, now));
  assert.match(
    strFromU8(exported["exercise_metrics.csv"]),
    /"incline_percent",7\.5,"%"/,
  );
  assert.match(
    strFromU8(exported["hydration_logs.csv"]),
    /,"2026-12-16",300,"Water",/,
  );

  const chicken = db.getFirstSync(
    "SELECT * FROM food_definitions WHERE id=?",
    catalog.foods[0].id,
  );
  const ingredient = ingredientFromFood(chicken);
  saveRecipe(db, {
    id: "saved-recipe",
    name: "Lunch",
    servings: 1,
    ingredients: [ingredient],
  });
  logRecipe(
    db,
    {
      ...when,
      id: "saved-meal",
      name: "Lunch",
      quantity: 1,
      meal: "Lunch",
      notes: "",
    },
    "saved-recipe",
    [ingredient],
  );
  const backup = snapshotBackup(db, "0.0.5", now);
  replaceFromBackup(restored, readBackup(JSON.stringify(backup)));
  assert.deepEqual(
    snapshotBackup(restored, "0.0.5", now).tables,
    backup.tables,
  );
  const corrupt = JSON.parse(JSON.stringify(backup));
  corrupt.tables.recipe_entries[0].food_log_id = "missing";
  assert.throws(() => readBackup(JSON.stringify(corrupt)), /missing reference/);
  delete backup.tables.recipes;
  delete backup.tables.recipe_entries;
  delete backup.tables.hydration_logs;
  backup.tables.food_logs = backup.tables.food_logs.filter(
    (log) => log.source !== "recipe",
  );
  backup.tables.training_logs = backup.tables.training_logs.filter(
    (log) => log.id !== "incline",
  );
  backup.schemaVersion = 6;
  replaceFromBackup(restored, readBackup(JSON.stringify(backup)));
  assert.equal(hydrationTotal(restored, today), 0);
  assert.equal(getRecipes(restored).length, 0);
  assert.equal(
    restored.getFirstSync("SELECT name FROM food_logs WHERE id='meal'").name,
    "Piletina – M5",
  );
});
