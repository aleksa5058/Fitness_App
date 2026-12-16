import type { SQLiteDatabase as DB } from "expo-sqlite";
import type { Stamp } from "./food";

export const measurementTypes = [
  "Weight",
  "Waist",
  "Hips",
  "Chest",
  "Upper arm",
  "Thigh",
  "Calf",
  "Neck",
  "Other circumference",
] as const;
export type MeasurementType = (typeof measurementTypes)[number];
export const measurementUnit = (type: MeasurementType) =>
  type === "Weight" ? "kg" : "cm";
export type Measurement = Stamp & {
  id: string;
  measurement_type: MeasurementType;
  value: number;
  unit: "kg" | "cm";
  notes: string;
};

export function saveMeasurement(db: DB, row: Measurement) {
  if (!Number.isFinite(row.value) || row.value <= 0 || row.value > 10000)
    throw Error("Enter a measurement above 0 and no greater than 10,000.");
  db.runSync(
    `INSERT INTO body_measurements VALUES(?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET measurement_type=excluded.measurement_type,value=excluded.value,
     unit=excluded.unit,notes=excluded.notes,local_date=excluded.local_date,local_time=excluded.local_time,
     timestamp=excluded.timestamp,zone=excluded.zone`,
    row.id,
    row.measurement_type,
    row.value,
    row.unit,
    row.notes,
    row.local_date,
    row.local_time,
    row.timestamp,
    row.zone,
  );
}
