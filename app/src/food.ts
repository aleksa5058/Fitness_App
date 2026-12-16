import type { SQLiteDatabase as DB } from "expo-sqlite";
export const keys = ["kcal", "protein", "carbs", "fat"] as const;
export type Values = Record<(typeof keys)[number], number>;
export type Food = Values & {
  id: string;
  name: string;
  unit: string;
  basis: number;
  brand: string;
  notes: string;
  source: string;
};
export type Stamp = {
  local_date: string;
  local_time: string;
  timestamp: string;
  zone: string;
};
export type Log = Stamp &
  Values & {
    id: string;
    food_id: string | null;
    name: string;
    unit: string;
    quantity: number;
    meal: string;
    notes: string;
    source: string;
  };
export type Dose = Stamp & {
  id: string;
  kind: string;
  dose: number;
  notes: string;
  linked_id: string | null;
};
export const fmt = (n: number) => String(Number(n.toFixed(2)));
export const timeNow = () => new Date().toTimeString().slice(0, 5);
export function stamp(day: string, time: string, old?: Stamp | null): Stamp {
  if (old && old.local_date === day && old.local_time === time)
    return {
      local_date: day,
      local_time: time,
      timestamp: old.timestamp,
      zone: old.zone,
    };
  const dt = new Date(day + "T" + time + ":00");
  if (
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    !/^\d\d:\d\d$/.test(time) ||
    Number.isNaN(dt.valueOf()) ||
    dt.getDate() !== Number(day.slice(-2)) ||
    dt.toTimeString().slice(0, 5) !== time
  )
    throw Error("Use a valid local date (YYYY-MM-DD) and time (HH:MM).");
  return {
    local_date: day,
    local_time: time,
    timestamp: dt.toISOString(),
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}
export function portion(food: Values, quantity: number, basis: number): Values {
  if (!(quantity > 0 && basis > 0)) throw Error("Use a positive quantity.");
  return Object.fromEntries(
    keys.map((k) => [k, (food[k] * quantity) / basis]),
  ) as Values;
}
export function check(n: number, positive = false) {
  if (!Number.isFinite(n) || n < 0 || n > 1e9 || (positive && n === 0))
    throw Error("Check amounts and nutrition values.");
  return n;
}
export const totals = (db: DB, day: string) =>
  db.getFirstSync<Values & { n: number }>(
    "SELECT count(*) n,coalesce(sum(kcal),0) kcal,coalesce(sum(protein),0) protein,coalesce(sum(carbs),0) carbs,coalesce(sum(fat),0) fat FROM food_logs WHERE local_date=?",
    day,
  )!;
export function putFood(db: DB, f: Food, edit = false) {
  const args = [
    f.name,
    f.basis,
    f.unit,
    ...keys.map((k) => check(f[k])),
    f.brand,
    f.notes,
  ];
  if (edit)
    db.runSync(
      "UPDATE food_definitions SET name=?,basis=?,unit=?,kcal=?,protein=?,carbs=?,fat=?,brand=?,notes=? WHERE id=?",
      ...args,
      f.id,
    );
  else
    db.runSync(
      "INSERT INTO food_definitions(name,basis,unit,kcal,protein,carbs,fat,brand,notes,id,source,import_version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
      ...args,
      f.id,
      f.source,
      f.source === "imported" ? 1 : null,
    );
}
export function putLog(db: DB, l: Log) {
  const link = db.getFirstSync<{ local_date: string }>(
    "SELECT local_date FROM supplement_logs WHERE linked_id=?",
    l.id,
  );
  if (link && link.local_date !== l.local_date)
    throw Error("Unlink this food in the whey entry before changing dates.");
  db.runSync(
    `INSERT INTO food_logs VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
ON CONFLICT(id) DO UPDATE SET name=excluded.name,food_id=excluded.food_id,source=excluded.source,quantity=excluded.quantity,unit=excluded.unit,kcal=excluded.kcal,protein=excluded.protein,carbs=excluded.carbs,fat=excluded.fat,meal=excluded.meal,notes=excluded.notes,local_date=excluded.local_date,local_time=excluded.local_time,timestamp=excluded.timestamp,zone=excluded.zone`,
    l.id,
    l.food_id,
    l.name,
    l.source,
    check(l.quantity, true),
    l.unit,
    ...keys.map((k) => check(l[k])),
    l.meal,
    l.notes,
    l.local_date,
    l.local_time,
    l.timestamp,
    l.zone,
  );
}
export function putDose(db: DB, d: Dose, newFood?: Log) {
  db.withTransactionSync(() => {
    if (newFood) putLog(db, newFood);
    if (
      d.linked_id &&
      !db.getFirstSync(
        "SELECT id FROM food_logs WHERE id=? AND local_date=?",
        d.linked_id,
        d.local_date,
      )
    )
      throw Error("Choose a food from the same day.");
    db.runSync(
      `INSERT INTO supplement_logs VALUES(?,?,?,?,?,?,?,?,?)
ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,dose=excluded.dose,linked_id=excluded.linked_id,notes=excluded.notes,local_date=excluded.local_date,local_time=excluded.local_time,timestamp=excluded.timestamp,zone=excluded.zone`,
      d.id,
      d.kind,
      check(d.dose, true),
      d.linked_id,
      d.notes,
      d.local_date,
      d.local_time,
      d.timestamp,
      d.zone,
    );
  });
}
export const maxBytes = 1048576;
function clean(value: unknown, max = 160) {
  if (
    typeof value !== "string" ||
    value.length > max ||
    /[\u0000-\u001f<>]|(?:[a-z]+:\/\/|javascript:|data:|www\.)/i.test(value)
  )
    throw Error("Invalid text");
  return value.trim();
}
export function preview(raw: string, existing: Food[], uuid: () => string) {
  if (raw.length > maxBytes) throw Error("File exceeds 1 MiB.");
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Error("Invalid JSON file.");
  }
  if (
    data?.kind !== "fitness_tracker_food_library" ||
    data.schemaVersion !== 1 ||
    !Array.isArray(data.foods) ||
    !data.foods.length ||
    data.foods.length > 2000
  )
    throw Error("Choose a v1 food catalog with 1–2,000 foods.");
  const ids = new Set(existing.map((f) => f.id)),
    names = new Set(existing.map((f) => f.name.toLowerCase()));
  let invalid = 0,
    duplicate = 0;
  const rows: { food: Food; similar: boolean }[] = [];
  for (const item of data.foods) {
    try {
      const id = item.id === undefined ? uuid() : clean(item.id),
        name = clean(item.name);
      if (!id || !name || (item.id !== undefined && id !== item.id))
        throw Error();
      const unit = item.basis.unit,
        basis = check(item.basis.quantity, true);
      if (
        !["g", "ml", "serving"].includes(unit) ||
        (unit === "serving" && basis !== 1)
      )
        throw Error();
      const n = item.nutrition;
      const food = {
        id,
        name,
        basis,
        unit,
        brand: clean(item.brand ?? ""),
        notes: clean(item.notes ?? "", 1000),
        source: "imported",
        kcal: check(n.kcal),
        protein: check(n.protein_g),
        carbs: check(n.carbs_g),
        fat: check(n.fat_g),
      };
      if (ids.has(id)) {
        duplicate++;
        continue;
      }
      rows.push({ food, similar: names.has(name.toLowerCase()) });
      ids.add(id);
      names.add(name.toLowerCase());
    } catch {
      invalid++;
    }
  }
  return { rows, invalid, duplicate };
}
export function importRows(
  db: DB,
  rows: ReturnType<typeof preview>["rows"],
  include: boolean,
) {
  const selected = rows.filter((r) => include || !r.similar);
  db.withTransactionSync(() => {
    for (const row of selected) putFood(db, row.food);
  });
  return selected.length;
}
