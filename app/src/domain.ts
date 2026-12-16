export function localKey(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function shift(date: Date, days: number) {
  const next = new Date(date);
  next.setHours(12, 0, 0, 0);
  next.setDate(next.getDate() + days);
  return next;
}
export function monday(date: Date) {
  return shift(date, -((date.getDay() + 6) % 7));
}
export function numberValue(input: string) {
  if (!/^\d+(?:[.,]\d+)?$/.test(input.trim()))
    throw Error("Enter a non-negative number.");
  const n = Number(input.trim().replace(",", "."));
  if (!Number.isFinite(n)) throw Error("Number too large.");
  return n;
}
export function scale(
  value: number,
  basis: number,
  quantity: number,
  unit: string,
  basisUnit: string,
) {
  if (
    unit !== basisUnit ||
    !["g", "ml", "serving"].includes(unit) ||
    ![value, basis, quantity].every(Number.isFinite) ||
    basis <= 0 ||
    value < 0 ||
    quantity < 0
  )
    throw Error("Invalid amount or unit");
  return (value * quantity) / basis;
}
export function weekRange(date: Date) {
  const start = monday(date);
  return { start: localKey(start), end: localKey(shift(start, 7)) };
}

export function displayDate(isoDay: string) {
  const [year, month, day] = isoDay.split("-");
  return [day, month, year].join("-");
}

export function parseDisplayDate(value: string) {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  const isoDay = [year, month, day].join("-");
  return isIsoDay(isoDay) ? isoDay : null;
}

export function isIsoDay(isoDay: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDay)) return false;
  const date = new Date(isoDay + "T12:00:00Z");
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === isoDay
  );
}
