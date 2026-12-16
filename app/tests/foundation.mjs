import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { migrate } from "../src/database.ts";
import {
  localKey,
  shift,
  monday,
  numberValue,
  scale,
  displayDate,
  parseDisplayDate,
} from "../src/domain.ts";
import catalog from "../assets/foods.json" with { type: "json" };
process.env.TZ = "Europe/Belgrade";
test("migration rolls back invalid seed and preserves existing settings on repeat", () => {
  const db = new DatabaseSync(":memory:");
  const c = {
    execSync: (s) => db.exec(s),
    runSync: (s, ...args) => db.prepare(s).run(...args),
    getFirstSync: (s) => db.prepare(s).get(),
  };
  assert.throws(
    () => migrate(c, [...catalog.foods, catalog.foods[0]]),
    /UNIQUE/,
  );
  assert.equal(c.getFirstSync("PRAGMA user_version").user_version, 0);
  migrate(c, catalog.foods);
  db.exec("UPDATE app_settings SET calories=2100");
  migrate(c, catalog.foods);
  assert.equal(
    c.getFirstSync("SELECT COUNT(*) n FROM food_definitions").n,
    catalog.foods.length,
  );
  assert.equal(
    c.getFirstSync("SELECT calories FROM app_settings").calories,
    2100,
  );
  db.exec("PRAGMA user_version=6");
  assert.throws(() => migrate(c, catalog.foods), /Newer/);
  db.close();
});
test("Belgrade local midnight, Sunday and DST changes", () => {
  assert.equal(localKey(new Date("2026-12-15T23:01:00Z")), "2026-12-16");
  for (const day of ["2026-03-29", "2026-10-25"]) {
    const sunday = new Date(day + "T12:00:00");
    assert.equal(localKey(shift(monday(sunday), 6)), day);
    assert.equal(
      localKey(monday(shift(sunday, 1))),
      localKey(shift(sunday, 1)),
    );
    assert.equal(shift(sunday, -1).getHours(), 12);
  }
});
test("units and decimal input", () => {
  assert.equal(numberValue("1,5"), 1.5);
  assert.throws(() => numberValue("-1"));
  assert.equal(scale(165, 100, 200, "g", "g"), 330);
  assert.throws(() => scale(165, 100, 200, "ml", "g"));
});

test("calendar input round-trips day-month-year without changing stored date keys", () => {
  assert.equal(displayDate("2026-12-05"), "05-12-2026");
  assert.equal(parseDisplayDate("05-12-2026"), "2026-12-05");
  assert.equal(parseDisplayDate("29-02-2024"), "2024-02-29");
  assert.equal(parseDisplayDate("29-02-2026"), null);
  assert.equal(parseDisplayDate("31-04-2026"), null);
  assert.equal(parseDisplayDate("2026-12-05"), null);
});
