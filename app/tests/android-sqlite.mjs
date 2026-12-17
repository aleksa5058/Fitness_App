import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { migrate } from "../src/database.ts";
import catalog from "../assets/foods.json" with { type: "json" };
// Use the same migration SQL in a disposable in-memory Android database.
// Only the bundled fixture is interpolated for the sqlite3 test shell.
const sql = [];
const capture = {
  execSync: (s) => sql.push(s + ";"),
  getFirstSync: () => ({ user_version: 0 }),
  runSync: (s, ...args) =>
    sql.push(
      s.replace(/\?/g, () => {
        const value = args.shift();
        return typeof value === "string"
          ? "'" + value.replaceAll("'", "''") + "'"
          : String(value);
      }) + ";",
    ),
};
const serial = process.env.FITNESS_TEST_ANDROID_SERIAL;
const deviceArgs = serial ? ["-s", serial] : ["-e"];
const avdName = process.env.FITNESS_TEST_ANDROID_AVD ?? "Fitness_API_37";

assert.equal(
  execFileSync("adb", [...deviceArgs, "emu", "avd", "name"], { encoding: "utf8" })
    .split("\n")[0]
    .trim(),
  avdName,
);
migrate(capture, catalog.foods);
const commit = "PRAGMA user_version=7; COMMIT;";
sql[sql.length - 1] = sql.at(-1).split("PRAGMA user_version=7")[0];
const input =
  [
    ".bail on",
    ...sql,
    "ROLLBACK;",
    "PRAGMA user_version;",
    "SELECT count(*) FROM sqlite_master WHERE name='food_definitions';",
    ...sql,
    commit,
    "PRAGMA user_version;",
    "SELECT count(*) FROM food_definitions;",
    "PRAGMA integrity_check;",
  ].join("\n") + "\n";
const output = execFileSync("adb", [...deviceArgs, "shell", "sqlite3", ":memory:"], {
  input,
  encoding: "utf8",
});
assert.deepEqual(output.trim().split(/\s+/), [
  "0",
  "0",
  "7",
  String(catalog.foods.length),
  "ok",
]);
console.log("Android SQLite rollback, retry and integrity passed");
