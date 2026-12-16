import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { migrate } from "../src/database.ts";
import {
  putLog,
  putFood,
  putDose,
  totals,
  portion,
  preview,
  importRows,
  stamp,
} from "../src/food.ts";
import catalog from "../assets/foods.json" with { type: "json" };
process.env.TZ = "Europe/Belgrade";
function setup() {
  const sql = new DatabaseSync(":memory:");
  const db = {
    execSync: (s) => sql.exec(s),
    runSync: (s, ...a) => sql.prepare(s).run(...a),
    getFirstSync: (s, ...a) => sql.prepare(s).get(...a),
    withTransactionSync: (fn) => {
      sql.exec("BEGIN");
      try {
        fn();
        sql.exec("COMMIT");
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
  };
  migrate(db, catalog.foods);
  return db;
}
const day = "2026-12-16",
  yesterday = "2026-12-15",
  when = stamp(day, "00:10");
function record(f) {
  return {
    ...when,
    id: "entry",
    food_id: f.id,
    name: f.name,
    quantity: 200,
    unit: f.unit,
    source: f.source,
    meal: "Lunch",
    notes: "",
    ...portion(f, 200, f.basis),
  };
}
test("snapshots, manual overrides, backdates and deletion", () => {
  const db = setup(),
    food = db.getFirstSync(
      "SELECT * FROM food_definitions WHERE id=?",
      catalog.foods[0].id,
    );
  const log = record(food);
  putLog(db, log);
  putFood(db, { ...food, kcal: 5 }, true);
  assert.equal(totals(db, day).kcal, 330);
  assert.equal(totals(db, day).protein, 62);
  db.runSync("DELETE FROM food_definitions WHERE id=?", food.id);
  assert.equal(totals(db, day).kcal, 330);
  putLog(db, {
    ...log,
    food_id: null,
    quantity: 100,
    kcal: 167,
    ...stamp(yesterday, "23:59"),
  });
  assert.equal(totals(db, day).n, 0);
  assert.equal(totals(db, yesterday).kcal, 167);
  db.execSync("DELETE FROM food_logs");
  assert.equal(totals(db, yesterday).n, 0);
});
test("whey created once, unique links, rollback and creatine", () => {
  const db = setup(),
    food = db.getFirstSync(
      "SELECT * FROM food_definitions WHERE id='generic-whey-powder'",
    );
  const log = record(food),
    dose = {
      ...when,
      id: "s",
      kind: "Whey",
      dose: 200,
      notes: "",
      linked_id: log.id,
    };
  putDose(db, dose, log);
  putDose(db, dose);
  putDose(db, { ...dose, id: "c", kind: "Creatine", dose: 5, linked_id: null });
  assert.equal(totals(db, day).kcal, 800);
  assert.throws(() => putDose(db, { ...dose, id: "other" }));
  assert.throws(() =>
    putDose(
      db,
      { ...dose, id: "other", dose: -1, linked_id: "second" },
      { ...log, id: "second" },
    ),
  );
  assert.equal(totals(db, day).n, 1);
  assert.throws(() => putLog(db, { ...log, ...stamp(yesterday, "10:00") }));
  db.execSync("DELETE FROM food_logs");
  assert.equal(
    db.getFirstSync("SELECT linked_id FROM supplement_logs WHERE id='s'")
      .linked_id,
    null,
  );
  assert.equal(totals(db, day).kcal, 0);
});
test("import handles invalid units, versions, malformed JSON, numbers, duplicate IDs and name decisions", () => {
  const db = setup(),
    item = catalog.foods[0],
    existing = [item];
  const parse = (foods) =>
    preview(JSON.stringify({ ...catalog, foods }), existing, () => "generated");
  const result = parse([
    item,
    { ...item, id: "match" },
    { ...item, id: undefined, name: "New food" },
    { ...item, basis: { unit: "kg", quantity: 1 } },
    { ...item, name: "https://invalid" },
    { ...item, nutrition: { ...item.nutrition, kcal: -1 } },
  ]);
  assert.equal(result.invalid, 3);
  assert.equal(result.duplicate, 1);
  assert.equal(result.rows[0].similar, true);
  assert.throws(() => preview("{", [], () => ""));
  assert.throws(() => preview('{"schemaVersion":4}', [], () => ""));
  assert.equal(importRows(db, result.rows, false), 1);
  assert.equal(
    db.getFirstSync("SELECT source FROM food_definitions WHERE id='generated'")
      .source,
    "imported",
  );
  assert.throws(() => importRows(db, result.rows, true));
  assert.equal(
    db.getFirstSync("SELECT count(*) n FROM food_definitions WHERE id='match'")
      .n,
    0,
  );
  assert.equal(importRows(db, result.rows.slice(0, 1), true), 1);
});
test("timestamps use local date, reject invalid day and DST gap", () => {
  assert.equal(when.timestamp, "2026-12-15T23:10:00.000Z");
  assert.throws(() => stamp("2026-02-31", "12:00"));
  assert.throws(() => stamp("2026-03-29", "02:30"));
});
