import { calorieHeadsUp } from "../reminders";
import { useState } from "react";
import { Text } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { Page, s } from "../ui";
import {
  displayDate,
  localKey,
  parseDisplayDate,
  numberValue,
} from "../domain";
import {
  totals,
  type Dose,
  type Log,
  type Food,
  stamp,
  timeNow,
  putDose,
  portion,
  check,
  fmt,
} from "../food";
import {
  Choice,
  Button,
  Options,
  Input,
  When,
  save,
  remove,
  macros,
  displayName,
} from "../forms";
export default function Supplement() {
  const db = useSQLiteContext();
  const p = useLocalSearchParams<{ id?: string; day?: string }>();
  const [doseId] = useState(() => randomUUID());
  const [newFoodId] = useState(() => randomUUID());
  const old = p.id
    ? db.getFirstSync<Dose>("SELECT * FROM supplement_logs WHERE id=?", p.id)
    : null;
  const [kind, setKind] = useState(old?.kind ?? "Creatine");
  const [amount, set] = useState(old ? String(old.dose) : "");
  const [day, setDay] = useState(
    displayDate(old?.local_date ?? p.day ?? localKey(new Date())),
  );
  const [time, setTime] = useState(old?.local_time ?? timeNow());
  const [notes, setNotes] = useState(old?.notes ?? "");
  const [mode, setMode] = useState(
    old?.linked_id ? "Link existing" : "Dose only",
  );
  const [food, choose] = useState<Food | null>(null);
  const [link, setLink] = useState(old?.linked_id ?? null);
  const existing = db.getAllSync<Log>(
    "SELECT * FROM food_logs WHERE local_date=? AND id NOT IN (SELECT linked_id FROM supplement_logs WHERE linked_id IS NOT NULL AND id<>?) ORDER BY local_time DESC",
    parseDisplayDate(day) ?? "",
    old?.id ?? "",
  );
  const selected = existing.find((f) => f.id === link);
  const add = kind === "Whey" && mode === "Add as food";
  const attach = kind === "Whey" && mode === "Link existing";
  function submit() {
    const dose = check(numberValue(amount), true),
      when = stamp(parseDisplayDate(day) ?? "", time, old);
    if (attach && !selected)
      throw Error("Select an existing food from this day.");
    if (add && !food) throw Error("Choose a library food.");
    const entry: Log | undefined =
      add && food
        ? {
            id: newFoodId,
            food_id: food.id,
            name: displayName(food),
            source: food.source,
            unit: "g",
            quantity: dose,
            meal: "",
            notes: "",
            ...when,
            ...portion(food, dose, food.basis),
          }
        : undefined;
    const before = entry ? totals(db, when.local_date).kcal : 0;
    putDose(
      db,
      {
        id: old?.id ?? doseId,
        kind,
        dose,
        notes,
        ...when,
        linked_id: entry?.id ?? (attach ? link : null),
      },
      entry,
    );
    if (entry) calorieHeadsUp(db, when.local_date, before);
  }
  const q = Number(amount.replace(",", "."));
  return (
    <Page back title={old ? "Edit supplement" : "Supplement"}>
      <Options current={kind} items={["Creatine", "Whey"]} onChange={setKind} />
      <Input numeric label="Dose (g)" value={amount} set={set} />
      <When {...{ day, time, setDay, setTime }} />
      {kind === "Whey" && (
        <>
          <Text style={s.label}>Nutrition</Text>
          <Options
            items={
              old?.linked_id
                ? ["Dose only", "Link existing"]
                : ["Dose only", "Link existing", "Add as food"]
            }
            current={mode}
            onChange={setMode}
          />
        </>
      )}
      <Text style={s.sub}>
        {add
          ? "Creates one linked food entry using the dose in grams. Already logged it? Use Link existing instead."
          : attach
            ? "Select a logged food. Its nutrition stays unchanged, even if you edit the dose."
            : "Dose only. No calories or macros added."}
      </Text>
      {old?.linked_id && (
        <Text style={s.sub}>
          Unlinking or deleting a dose keeps the food entry. Edit or delete its
          nutrition separately in the journal.
        </Text>
      )}
      {attach &&
        (existing.length ? (
          existing.map((l) => (
            <Button
              key={l.id}
              primary={link === l.id}
              onPress={() => setLink(l.id)}
              title={
                l.local_time +
                " · " +
                l.name +
                " · " +
                fmt(l.quantity) +
                " " +
                l.unit
              }
            />
          ))
        ) : (
          <Text style={s.sub}>No unlinked food entries on this date.</Text>
        ))}
      {add && (
        <>
          <Choice food={food} choose={choose} grams />
          {food && q > 0 && Number.isFinite(q) && (
            <Text style={s.text}>{macros(portion(food, q, food.basis))}</Text>
          )}
        </>
      )}
      <Input
        label="Notes (optional)"
        value={notes}
        set={setNotes}
        limit={1000}
      />
      <Button primary title="Save supplement" onPress={() => save(submit)} />
      <Button title="Cancel" onPress={() => router.back()} />
      {old && (
        <Button
          danger
          title="Delete supplement"
          onPress={() =>
            remove(
              () =>
                db.runSync("DELETE FROM supplement_logs WHERE id=?", old.id),
              "Delete this dose? Any linked food and its nutrition will remain.",
            )
          }
        />
      )}
    </Page>
  );
}
