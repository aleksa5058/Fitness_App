import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { migrate } from "../src/database.ts";
import {
  storeTemplate,
  storeTraining,
  storeExercise,
  exercises,
  templates,
  history,
  activityTotals,
  volume,
  draft,
  actual,
  targetsFor,
  deleteExercise,
  duplicateSet,
  matchingPreviousSets,
  previousWorkout,
  walking,
} from "../src/training.ts";
import { stamp } from "../src/food.ts";
import catalog from "../assets/foods.json" with { type: "json" };
function open(path = ":memory:") {
  const s = new DatabaseSync(path);
  const db = {
    execSync: (q) => s.exec(q),
    getFirstSync: (q, ...args) => s.prepare(q).get(...args),
    getAllSync: (q, ...args) => s.prepare(q).all(...args),
    runSync: (q, ...args) => s.prepare(q).run(...args),
    close: () => s.close(),
    withTransactionSync: (fn) => {
      s.exec("BEGIN");
      try {
        fn();
        s.exec("COMMIT");
      } catch (e) {
        s.exec("ROLLBACK");
        throw e;
      }
    },
  };
  migrate(db, catalog.foods);
  return db;
}
const day = "2026-12-16";
const row = {
  id: "row",
  name: "Row",
  category: "Strength",
  tags: "Back",
  description: "",
  url: "",
  metrics: ["sets", "reps", "load_kg", "estimated_kcal"],
  targets: { sets: "3", reps: "10–15" },
};
const walk = {
  ...row,
  id: "walk",
  name: "Walk",
  category: "Cardio",
  metrics: ["distance_km", "duration_min", "estimated_kcal"],
  targets: {},
};
const plan = { id: "plan", name: "A", items: [row, walk] };
const header = {
  ...stamp(day, "12:34"),
  id: "session",
  kind: "Workout",
  template_id: "plan",
  name: "A",
  notes: "",
  kcal_override: null,
};
function fill(db) {
  storeExercise(db, row);
  storeExercise(db, walk);
  storeTemplate(db, plan);
}
const performed = {
  ...draft(row),
  sets: [8, 8, 10].map((n) => ({ reps: "12", load_kg: String(n) })),
  values: { estimated_kcal: "70" },
};
test("ordered templates, skips, set snapshots and volume survive edits and reopen", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "fitness-m3-"));
  const path = join(folder, "test.db");
  let db = open(path);
  t.after(() => {
    db.close();
    rmSync(folder, { recursive: true });
  });
  fill(db);
  assert.deepEqual(
    templates(db)[0].items.map((e) => e.id),
    ["row", "walk"],
  );
  assert.equal(draft(row).sets.length, 3);
  storeTraining(db, header, [
    performed,
    { ...draft(walk), skipped: true, values: { estimated_kcal: "99" } },
  ]);
  storeTemplate(db, {
    ...plan,
    items: [walk, { ...row, targets: { sets: "5" } }],
  });
  storeExercise(db, { ...row, name: "Updated", metrics: ["count"] });
  db.close();
  db = open(path);
  const log = history(db)[0];
  assert.equal(log.entries[0].exercise.name, "Row");
  assert.equal(log.entries[0].exercise.targets.sets, "3");
  assert.equal(log.kcal, 70);
  assert.equal(log.entries[1].skipped, true);
  assert.deepEqual(
    log.entries[0].sets.map((s) => s.load_kg),
    [8, 8, 10],
  );
  assert.equal(volume(log.entries[0].sets), 312);
  assert.equal(templates(db)[0].items[0].id, "walk");
  assert.throws(() => deleteExercise(db, "row"));
  db.execSync("DELETE FROM workouts");
  deleteExercise(db, "row");
  assert.equal(history(db)[0].template_id, null);
  assert.equal(history(db)[0].entries.length, 2);
});
test("5 km blank estimate, explicit zero, override, backdate and deletion", () => {
  const db = open();
  fill(db);
  const standalone = {
    ...header,
    id: "solo",
    name: "Walk",
    kind: "Activity",
    template_id: null,
  };
  const five = { ...draft(walk), values: { distance_km: "5" } };
  storeTraining(db, standalone, [five]);
  assert.equal(history(db)[0].entries[0].values.distance_km, 5);
  assert.equal(activityTotals(db, day).kcal, null);
  storeTraining(db, header, [
    performed,
    { ...five, values: { estimated_kcal: "40" } },
  ]);
  assert.equal(activityTotals(db, day).kcal, 110);
  assert.equal(activityTotals(db, day).known, 1);
  storeTraining(db, { ...header, kcal_override: 80 }, [performed]);
  assert.equal(activityTotals(db, day).kcal, 80);
  storeTraining(db, { ...header, kcal_override: 0 }, [performed]);
  assert.equal(activityTotals(db, day).kcal, 0);
  storeTraining(db, { ...header, ...stamp("2026-12-15", "12:34") }, [
    performed,
  ]);
  assert.equal(activityTotals(db, day).kcal, null);
  assert.equal(history(db, { day: "2026-12-15" })[0].kcal, 70);
  db.execSync("DELETE FROM training_logs WHERE id='solo'");
  assert.equal(history(db, { day }).length, 0);
  db.close();
});
test("custom metrics, invalid values and transactional template rollback", () => {
  const db = open();
  fill(db);
  const custom = {
    ...walk,
    id: "custom",
    metrics: ["score", "count", "duration_min"],
  };
  storeExercise(db, custom);
  assert.equal(exercises(db).length, 3);
  const d = {
    ...draft(custom),
    values: { score: "7,5", count: "10", duration_min: "2.5" },
  };
  storeTraining(db, header, [d]);
  assert.deepEqual(history(db)[0].entries[0].values, {
    score: 7.5,
    count: 10,
    duration_min: 2.5,
  });
  assert.throws(() => actual({ ...d, values: { count: "1.5" } }));
  assert.throws(() => actual({ ...d, values: { score: "-1" } }));
  assert.throws(() => actual(draft(row)));
  assert.throws(() => targetsFor(row.metrics, { reps: "12–8" }));
  assert.throws(() => storeTraining(db, header, [{ ...d, skipped: true }]));
  assert.throws(() =>
    storeTemplate(db, { ...plan, items: [walk, { ...row, id: "missing" }] }),
  );
  assert.equal(templates(db)[0].items.length, 2);
  assert.equal(templates(db)[0].items[0].name, "Row");
  db.close();
});

test("duplicate and copy sets preserve originals and match exercise occurrences", (t) => {
  const db = open();
  t.after(() => db.close());
  fill(db);
  const sets = duplicateSet(performed.sets, 0);
  assert.equal(sets.length, 4);
  assert.deepEqual(sets[0], sets[1]);
  sets[1].reps = "15";
  assert.equal(sets[0].reps, "12");
  storeTraining(db, header, [
    performed,
    { ...performed, sets: [{ reps: "18", load_kg: "11" }] },
  ]);
  storeTraining(
    db,
    { ...header, id: "future", ...stamp("2026-12-17", "12:34") },
    [performed],
  );
  const previous = previousWorkout(db, plan.id, day, "18:00");
  assert.equal(previous.local_date, day);
  const compatible = matchingPreviousSets(
    [row, { ...row, metrics: ["sets", "reps"] }, walk],
    JSON.parse(previous.entries),
  );
  assert.deepEqual(
    compatible[0].map((set) => set.load_kg),
    ["8", "8", "10"],
  );
  assert.deepEqual(compatible[1], [{ reps: "18" }]);
  assert.deepEqual(compatible[2], []);
});

test("Walking can be saved without a Workout or exercise definition", (t) => {
  const db = open();
  t.after(() => db.close());
  storeTraining(
    db,
    { ...header, kind: "Activity", name: walking.name, template_id: null },
    [{ ...draft(walking), values: { distance_km: "5", duration_min: "45" } }],
  );
  assert.equal(exercises(db).length, 0);
  assert.equal(history(db)[0].kind, "Activity");
  assert.equal(history(db)[0].template_id, null);
  assert.equal(history(db)[0].entries[0].values.distance_km, 5);
  assert.equal(activityTotals(db, day).kcal, null);
});
