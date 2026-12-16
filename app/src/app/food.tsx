import { calorieHeadsUp } from "../reminders";
import { useState } from "react";
import { View, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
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
  type Food,
  type Log,
  type Values,
  keys,
  portion,
  stamp,
  timeNow,
  putLog,
  putFood,
  check,
} from "../food";
import {
  Input,
  When,
  Choice,
  Button,
  Options,
  macros,
  displayName,
  save,
  remove,
} from "../forms";
export default function FoodForm() {
  const db = useSQLiteContext();
  const p = useLocalSearchParams<{
    id?: string;
    food?: string;
    day?: string;
    definition?: string;
  }>();
  const [entryId] = useState(() => randomUUID());
  const editingLibrary = p.definition === "yes";
  const old =
    p.id && !editingLibrary
      ? db.getFirstSync<Log>("SELECT * FROM food_logs WHERE id=?", p.id)
      : null;
  const [food, choose] = useState<Food | null>(() =>
    p.food
      ? db.getFirstSync<Food>(
          "SELECT * FROM food_definitions WHERE id=?",
          p.food,
        )
      : old
        ? { ...old, basis: old.quantity, brand: "", id: old.food_id ?? "" }
        : null,
  );
  const [mode, setMode] = useState(old && !old.food_id ? "One-off" : "Library");
  const library = !editingLibrary && mode === "Library";
  const [name, setName] = useState(food?.name ?? "");
  const [brand, setBrand] = useState(food?.brand ?? "");
  const [unit, setUnit] = useState(food?.unit ?? "g");
  const [amount, setAmount] = useState(String(food?.basis ?? 100));
  const [notes, setNotes] = useState(
    old?.notes ?? (editingLibrary ? (food?.notes ?? "") : ""),
  );
  const [meal, setMeal] = useState(old?.meal || "No label");
  const [day, setDay] = useState(
    displayDate(old?.local_date ?? p.day ?? localKey(new Date())),
  );
  const [time, setTime] = useState(old?.local_time ?? timeNow());
  const [overrides, setOverrides] = useState<
    Partial<Record<keyof Values, string>>
  >(
    editingLibrary
      ? Object.fromEntries(keys.map((k) => [k, food ? String(food[k]) : ""]))
      : {},
  );
  const quantity = Number(amount.replace(",", "."));
  const scales = library || (!editingLibrary && !!old && food?.unit === unit);
  const computed =
    food && scales && quantity > 0 && Number.isFinite(quantity)
      ? portion(food, quantity, food.basis)
      : null;
  function value(k: keyof Values) {
    return (
      overrides[k] ?? (computed ? String(Number(computed[k].toFixed(6))) : "")
    );
  }
  const labels = {
    kcal: "Calories (kcal)",
    protein: "Protein (g)",
    carbs: "Carbs (g)",
    fat: "Fat (g)",
  };
  function values() {
    return Object.fromEntries(
      keys.map((k) => [
        k,
        check(
          overrides[k] === undefined && computed
            ? computed[k]
            : numberValue(value(k)),
        ),
      ]),
    ) as Values;
  }
  function submit() {
    const basis = check(numberValue(amount), true);
    const title = library && food ? displayName(food) : name.trim();
    if (!title) throw Error("Enter a food name.");
    const nutrition = values();
    if (editingLibrary) {
      if (unit === "serving" && basis !== 1)
        throw Error("Use 1 serving as the reference amount.");
      putFood(
        db,
        {
          id: food?.id ?? entryId,
          name: title,
          brand: brand.trim(),
          unit,
          basis,
          notes,
          ...nutrition,
          source: food?.source ?? "custom",
        },
        !!food,
      );
    } else {
      const when = stamp(parseDisplayDate(day) ?? "", time, old);
      const before = totals(db, when.local_date).kcal;
      putLog(db, {
        id: old?.id ?? entryId,
        food_id: library && food ? food.id : null,
        name: title,
        source: library && food ? food.source : "manual",
        quantity: basis,
        unit: library && food ? food.unit : unit,
        meal: meal === "No label" ? "" : meal,
        notes,
        ...nutrition,
        ...when,
      });
      calorieHeadsUp(db, when.local_date, before);
    }
  }
  function preview() {
    try {
      return macros(values());
    } catch {
      return "Enter all four nutrition values.";
    }
  }
  return (
    <Page
      back
      title={
        editingLibrary
          ? food
            ? "Edit food"
            : "Custom food"
          : old
            ? "Edit entry"
            : "Log food"
      }
      sub={editingLibrary ? "Changes apply to future entries." : day}
    >
      {!editingLibrary && (
        <Options
          items={["Library", "One-off"]}
          current={mode}
          onChange={(v) => {
            if (mode !== v) {
              setMode(v);
              choose(null);
              setOverrides({});
              setName("");
            }
          }}
        />
      )}
      {library ? (
        <Choice
          food={food}
          choose={(f) => {
            choose(f);
            setOverrides({});
            setAmount(String(f?.basis ?? 100));
          }}
        />
      ) : (
        <>
          <Input label="Food name" value={name} set={setName} />
          {editingLibrary && (
            <Input label="Brand (optional)" value={brand} set={setBrand} />
          )}
          <Options
            items={["g", "ml", "serving"]}
            current={unit}
            onChange={(v) => {
              setUnit(v);
              if (v === "serving") setAmount("1");
            }}
          />
        </>
      )}
      {(!library || food) && (
        <>
          <Input
            numeric
            label={
              (editingLibrary ? "Reference amount" : "Quantity") +
              " (" +
              (library ? food?.unit : unit) +
              ")"
            }
            value={amount}
            set={(v) => {
              setAmount(v);
              if (scales) setOverrides({});
            }}
          />
          <View style={s.card}>
            <Text style={s.text}>
              {editingLibrary
                ? "Nutrition per reference amount"
                : "Nutrition for this quantity"}
            </Text>
            {scales && (
              <Text style={s.sub}>
                Adjust any value for this entry. Changing quantity resets manual
                adjustments.
              </Text>
            )}
            {[keys.slice(0, 2), keys.slice(2)].map((row) => (
              <View key={row[0]} style={s.row}>
                {row.map((k) => (
                  <Input
                    numeric
                    key={k}
                    label={labels[k]}
                    value={value(k)}
                    set={(text) => setOverrides({ ...overrides, [k]: text })}
                  />
                ))}
              </View>
            ))}
            <Text style={s.sub}>{preview()}</Text>
          </View>
          {!editingLibrary && (
            <>
              <When {...{ day, time, setDay, setTime }} />
              <Options
                items={[
                  "No label",
                  "Breakfast",
                  "Lunch",
                  "Dinner",
                  "Snack",
                  "Other",
                ]}
                current={meal}
                onChange={setMeal}
              />
            </>
          )}
          <Input
            label="Notes (optional)"
            value={notes}
            set={setNotes}
            limit={1000}
          />
          <Button
            primary
            title={editingLibrary ? "Save to library" : "Save food entry"}
            onPress={() => save(submit)}
          />
        </>
      )}
      <Button title="Cancel" onPress={() => router.back()} />
      {old && (
        <Button
          danger
          title="Delete entry"
          onPress={() =>
            remove(
              () => db.runSync("DELETE FROM food_logs WHERE id=?", old.id),
              "This removes its nutrition. Any linked whey stays as dose only.",
            )
          }
        />
      )}
      {editingLibrary && food && (
        <Button
          danger
          title="Delete from library"
          onPress={() =>
            remove(
              () =>
                db.runSync("DELETE FROM food_definitions WHERE id=?", food.id),
              "Logged entries retain their recorded values.",
            )
          }
        />
      )}
    </Page>
  );
}
