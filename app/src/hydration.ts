import type { SQLiteDatabase as DB } from "expo-sqlite";
import { check, type Stamp } from "./food.ts";

export type Hydration = Stamp & {
  id: string;
  amount_ml: number;
  notes: string;
};

export function hydrationForDay(db: DB, day: string) {
  return db.getAllSync<Hydration>(
    "SELECT * FROM hydration_logs WHERE local_date=? ORDER BY local_time DESC",
    day,
  );
}

export function hydrationTotal(db: DB, day: string) {
  return db.getFirstSync<{ amount: number }>(
    "SELECT COALESCE(SUM(amount_ml),0) amount FROM hydration_logs WHERE local_date=?",
    day,
  )!.amount;
}

export function saveHydration(db: DB, record: Hydration) {
  db.runSync(
    `INSERT INTO hydration_logs VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
     amount_ml=excluded.amount_ml,notes=excluded.notes,local_date=excluded.local_date,local_time=excluded.local_time,
     timestamp=excluded.timestamp,zone=excluded.zone`,
    record.id,
    check(record.amount_ml, true),
    record.notes,
    record.local_date,
    record.local_time,
    record.timestamp,
    record.zone,
  );
}
