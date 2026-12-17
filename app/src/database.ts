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
export const schemaVersion = 7;
export function migrate(db: Connection, foods: Food[]) {
  db.execSync("PRAGMA foreign_keys=ON;");
  const version = db.getFirstSync<{ user_version: number }>(
    "PRAGMA user_version",
  )!.user_version;
  if (version > schemaVersion) throw Error("Newer database version");
  if (version === schemaVersion) return;
  db.execSync("BEGIN IMMEDIATE");
  try {
    if (version === 0) {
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
    }
    if (version < 2)
      db.execSync(`
ALTER TABLE food_definitions ADD COLUMN brand TEXT NOT NULL DEFAULT '';
ALTER TABLE food_definitions ADD COLUMN notes TEXT NOT NULL DEFAULT '';
ALTER TABLE food_definitions ADD COLUMN import_version INTEGER;
CREATE TABLE food_logs(
 id TEXT PRIMARY KEY NOT NULL,food_id TEXT REFERENCES food_definitions(id) ON DELETE SET NULL,
 name TEXT NOT NULL,source TEXT NOT NULL,quantity REAL NOT NULL CHECK(quantity>0),
 unit TEXT NOT NULL CHECK(unit IN ('g','ml','serving')),
 kcal REAL NOT NULL CHECK(kcal>=0),protein REAL NOT NULL CHECK(protein>=0),
 carbs REAL NOT NULL CHECK(carbs>=0),fat REAL NOT NULL CHECK(fat>=0),
 meal TEXT NOT NULL,notes TEXT NOT NULL,local_date TEXT NOT NULL,local_time TEXT NOT NULL,
 timestamp TEXT NOT NULL,zone TEXT NOT NULL);
CREATE INDEX food_date ON food_logs(local_date,local_time);
CREATE TABLE supplement_logs(
 id TEXT PRIMARY KEY NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('Creatine','Whey')),dose REAL NOT NULL CHECK(dose>0),
 linked_id TEXT UNIQUE REFERENCES food_logs(id) ON DELETE SET NULL,
 notes TEXT NOT NULL,local_date TEXT NOT NULL,local_time TEXT NOT NULL,timestamp TEXT NOT NULL,zone TEXT NOT NULL,
 CHECK(kind='Whey' OR linked_id IS NULL));
CREATE INDEX supplement_date ON supplement_logs(local_date,local_time);
`);
    if (version < 3)
      db.execSync(`
CREATE TABLE exercises(id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,category TEXT NOT NULL,tags TEXT NOT NULL,description TEXT NOT NULL,url TEXT NOT NULL,metrics TEXT NOT NULL,targets TEXT NOT NULL);
CREATE TABLE workouts(id TEXT PRIMARY KEY NOT NULL,program_id TEXT NOT NULL REFERENCES programs(id),name TEXT NOT NULL);
CREATE TABLE workout_items(workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,position INTEGER NOT NULL, exercise_id TEXT NOT NULL REFERENCES exercises(id),targets TEXT NOT NULL, PRIMARY KEY(workout_id,position));
CREATE INDEX exercise_usage ON workout_items(exercise_id);
CREATE TABLE training_logs(id TEXT PRIMARY KEY NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('Workout','Activity')),template_id TEXT REFERENCES workouts(id) ON DELETE SET NULL,name TEXT NOT NULL,local_date TEXT NOT NULL,local_time TEXT NOT NULL,timestamp TEXT NOT NULL,zone TEXT NOT NULL,notes TEXT NOT NULL,kcal_override REAL CHECK(kcal_override>=0),kcal REAL CHECK(kcal>=0),entries TEXT NOT NULL);
CREATE INDEX training_date ON training_logs(local_date,local_time);
`);
    if (version < 4)
      db.execSync(`
ALTER TABLE training_logs ADD COLUMN source_workout_id TEXT;
UPDATE training_logs SET source_workout_id=template_id;
CREATE TABLE workout_plans(
 id TEXT PRIMARY KEY NOT NULL, workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
 local_date TEXT NOT NULL, local_time TEXT NOT NULL, lead_minutes INTEGER NOT NULL CHECK(lead_minutes BETWEEN 0 AND 10080),
 skipped INTEGER NOT NULL DEFAULT 0 CHECK(skipped IN (0,1)),
 completed_id TEXT UNIQUE REFERENCES training_logs(id) ON DELETE SET NULL
);
CREATE INDEX workout_plan_day ON workout_plans(local_date,local_time);
CREATE TABLE quests(
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, metric TEXT NOT NULL CHECK(metric IN ('workouts','activities','distance_km','duration_min')),
 filter_kind TEXT NOT NULL CHECK(filter_kind IN ('all','category','tag','workout')), filter_value TEXT NOT NULL,
 target REAL NOT NULL CHECK(target>0)
);
CREATE TABLE reminder_settings(
 id INTEGER PRIMARY KEY CHECK(id=1), workouts INTEGER NOT NULL DEFAULT 0, weekly INTEGER NOT NULL DEFAULT 0,
 weekly_time TEXT NOT NULL DEFAULT '19:00', calories INTEGER NOT NULL DEFAULT 0, threshold INTEGER NOT NULL DEFAULT 90
);
INSERT INTO reminder_settings(id) VALUES(1);
CREATE TABLE calorie_alert_days(local_date TEXT PRIMARY KEY NOT NULL);
`);
    if (version < 5)
      db.execSync(`
CREATE TABLE quest_workout_requirements(
 quest_id TEXT NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
 workout_id TEXT NOT NULL, workout_name TEXT NOT NULL,
 required INTEGER NOT NULL CHECK(required > 0 AND typeof(required)='integer'),
 PRIMARY KEY(quest_id,workout_id)
);
INSERT INTO quest_workout_requirements
 SELECT q.id,q.filter_value,COALESCE(w.name,(
  SELECT t.name FROM training_logs t WHERE t.source_workout_id=q.filter_value
  ORDER BY t.local_date DESC,t.local_time DESC LIMIT 1
 ),'Archived Workout'),q.target
 FROM quests q LEFT JOIN workouts w ON w.id=q.filter_value
 WHERE q.metric='workouts' AND q.filter_kind='workout';
`);
    if (version < 6)
      db.execSync(`
CREATE TABLE body_measurements(
 id TEXT PRIMARY KEY NOT NULL, measurement_type TEXT NOT NULL CHECK(measurement_type IN ('Weight','Waist','Hips','Chest','Upper arm','Thigh','Calf','Neck','Other circumference')),
 value REAL NOT NULL CHECK(value>0 AND value<=10000),
 unit TEXT NOT NULL CHECK((measurement_type='Weight' AND unit='kg') OR (measurement_type<>'Weight' AND unit='cm')),
 notes TEXT NOT NULL, local_date TEXT NOT NULL, local_time TEXT NOT NULL, timestamp TEXT NOT NULL, zone TEXT NOT NULL
);
CREATE INDEX measurement_date ON body_measurements(local_date,local_time);
`);
    db.execSync(`
CREATE TABLE recipes(
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, servings REAL NOT NULL CHECK(servings>0), ingredients TEXT NOT NULL
);
CREATE TABLE recipe_entries(
 food_log_id TEXT PRIMARY KEY NOT NULL REFERENCES food_logs(id) ON DELETE CASCADE,
 recipe_id TEXT REFERENCES recipes(id) ON DELETE SET NULL, ingredients TEXT NOT NULL
);
CREATE TABLE hydration_logs(
 id TEXT PRIMARY KEY NOT NULL, amount_ml REAL NOT NULL CHECK(amount_ml>0 AND amount_ml<=1000000000),
 notes TEXT NOT NULL, local_date TEXT NOT NULL, local_time TEXT NOT NULL, timestamp TEXT NOT NULL, zone TEXT NOT NULL
);
CREATE INDEX hydration_date ON hydration_logs(local_date,local_time);
PRAGMA user_version=${schemaVersion}; COMMIT`);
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
