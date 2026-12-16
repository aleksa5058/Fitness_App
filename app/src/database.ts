import type { SQLiteDatabase } from "expo-sqlite";
type Food = {
  id: string;
  name: string;
  basis: { quantity: number; unit: string };
  nutrition: {
    kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  };
};
type Connection = Pick<SQLiteDatabase, "execSync" | "getFirstSync" | "runSync">;
export function migrate(db: Connection, foods: Food[]) {
  db.execSync("PRAGMA foreign_keys=ON;");
  const version = db.getFirstSync<{ user_version: number }>(
    "PRAGMA user_version",
  )!.user_version;
  if (version > 1) throw Error("Newer database version");
  if (version === 1) return;
  db.execSync("BEGIN IMMEDIATE");
  try {
    db.execSync(`CREATE TABLE app_settings(id INTEGER PRIMARY KEY CHECK(id=1),calories REAL CHECK(calories>0),protein REAL CHECK(protein>0));
INSERT INTO app_settings(id) VALUES(1);
CREATE TABLE programs(id TEXT PRIMARY KEY,name TEXT NOT NULL);
INSERT INTO programs VALUES('default','My program');
CREATE TABLE food_definitions(id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL CHECK(length(trim(name))>0),basis REAL NOT NULL CHECK(basis>0),unit TEXT NOT NULL CHECK(unit IN ('g','ml','serving')),kcal REAL NOT NULL CHECK(kcal>=0),protein REAL NOT NULL CHECK(protein>=0),carbs REAL NOT NULL CHECK(carbs>=0),fat REAL NOT NULL CHECK(fat>=0),source TEXT NOT NULL CHECK(source IN ('bundled','custom','imported')));`);
    for (const { id, name, basis, nutrition: n } of foods)
      db.runSync(
        "INSERT INTO food_definitions VALUES(?,?,?,?,?,?,?,?,'bundled')",
        id,
        name,
        basis.quantity,
        basis.unit,
        n.kcal,
        n.protein_g,
        n.carbs_g,
        n.fat_g,
      );
    db.execSync("PRAGMA user_version=1; COMMIT");
  } catch (e) {
    db.execSync("ROLLBACK");
    throw e;
  }
}
export type Goals = { calories: number | null; protein: number | null };
export const goals = (db: SQLiteDatabase) =>
  db.getFirstSync<Goals>(
    "SELECT calories,protein FROM app_settings WHERE id=1",
  )!;
