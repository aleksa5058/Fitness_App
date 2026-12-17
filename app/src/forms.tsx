import { hydrationForDay } from "./hydration";
import type { Measurement } from "./measurements";
import { displayDate } from "./domain";
import {
  history,
  labels,
  volume,
  type Metric,
  type Training,
} from "./training";
import { useState, useCallback } from "react";
import { Text, View, Pressable, TextInput, Alert } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { s, mint, muted, green, bg, field, ink, Card } from "./ui";
import { type Food, type Log, type Dose, type Values, fmt } from "./food";
export function useRefresh() {
  const [, set] = useState(0);
  useFocusEffect(
    useCallback(() => {
      set((v) => v + 1);
    }, []),
  );
}
export function Input({
  label,
  value,
  set,
  numeric = false,
  hint = "",
  limit = 160,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
  numeric?: boolean;
  hint?: string;
  limit?: number;
}) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={s.sub}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={set}
        style={s.input}
        keyboardType={numeric ? "decimal-pad" : "default"}
        placeholderTextColor={muted}
        placeholder={hint}
        maxLength={limit}
        autoCapitalize="none"
      />
    </View>
  );
}
export function Button({
  title,
  onPress,
  primary = false,
  danger = false,
}: {
  title: string;
  onPress: () => void;
  primary?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        {
          paddingHorizontal: 14,
          backgroundColor: primary ? mint : field,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text
        style={[s.text, { color: danger ? "#FFAD99" : primary ? bg : ink }]}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Options({
  items,
  current,
  onChange,
}: {
  items: string[];
  current: string;
  onChange: (s: string) => void;
}) {
  return (
    <View style={[s.row, { flexWrap: "wrap", gap: 6 }]}>
      {items.map((x) => (
        <Pressable
          key={x}
          accessibilityRole="radio"
          accessibilityState={{ checked: current === x }}
          style={[
            s.button,
            {
              paddingHorizontal: 14,
              backgroundColor: current === x ? green : field,
            },
          ]}
          onPress={() => onChange(x)}
        >
          <Text
            style={[
              s.text,
              { fontSize: 14, color: current === x ? "#99E4C1" : ink },
            ]}
          >
            {x}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export const macros = (v: Values) =>
  fmt(v.kcal) +
  " kcal · " +
  fmt(v.protein) +
  " g protein · " +
  fmt(v.carbs) +
  " g carbs · " +
  fmt(v.fat) +
  " g fat";
export const displayName = (f: Food) =>
  [f.name, f.brand].filter(Boolean).join(" · ");
export function Choice({
  food,
  choose,
  grams = false,
}: {
  food: Food | null;
  choose: (f: Food | null) => void;
  grams?: boolean;
}) {
  const db = useSQLiteContext();
  const [q, set] = useState(grams ? "whey" : "");
  if (food)
    return (
      <Card
        icon="coffee"
        title={displayName(food)}
        detail={
          food.basis +
          " " +
          food.unit +
          " · " +
          fmt(food.kcal) +
          " kcal · Tap to change"
        }
        onPress={() => {
          choose(null);
          set("");
        }}
      />
    );
  const matches = db.getAllSync<Food>(
    "SELECT * FROM food_definitions WHERE instr(lower(name||' '||brand),lower(?)) AND (?=0 OR unit='g') ORDER BY name LIMIT 6",
    q.trim(),
    Number(grams),
  );
  return (
    <>
      <Input
        label={grams ? "Search foods measured in grams" : "Search foods"}
        value={q}
        set={set}
        hint="Name or brand"
      />
      {matches.map((f) => (
        <Pressable
          key={f.id}
          style={[s.button, { alignItems: "flex-start", padding: 12 }]}
          onPress={() => choose(f)}
        >
          <Text style={s.text}>{displayName(f)}</Text>
          <Text style={s.sub}>
            {fmt(f.kcal)} kcal per {f.basis} {f.unit}
          </Text>
        </Pressable>
      ))}
      {!matches.length && (
        <Text style={s.sub}>
          No matches. Try another name or create a food in the library.
        </Text>
      )}
    </>
  );
}
export function When({
  day,
  time,
  setDay,
  setTime,
}: {
  day: string;
  time: string;
  setDay: (v: string) => void;
  setTime: (v: string) => void;
}) {
  return (
    <View style={s.row}>
      <Input label="Date · DD-MM-YYYY" value={day} set={setDay} limit={10} />
      <Input label="Time · HH:MM" value={time} set={setTime} limit={5} />
    </View>
  );
}
export function save(action: () => void) {
  try {
    action();
    router.back();
  } catch (e) {
    Alert.alert(
      "Could not save",
      e instanceof Error &&
        !/sqlite|database|exception|constraint/i.test(e.message)
        ? e.message
        : "Check the values and try again.",
    );
  }
}
export function remove(action: () => void, detail: string) {
  Alert.alert("Delete entry?", detail, [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: () => save(action) },
  ]);
}
export function TrainingCard({
  log,
  dated = false,
}: {
  log: Training;
  dated?: boolean;
}) {
  const summary = log.entries
    .filter((e) => !e.skipped)
    .map((e) => {
      const kg = volume(e.sets);
      return [
        log.kind === "Workout" ? e.exercise.name : null,
        ...Object.entries(e.values)
          .filter(([k]) => k !== "estimated_kcal")
          .map(([k, v]) => labels[k as Metric] + " " + fmt(v)),
        kg === null ? null : fmt(kg) + " kg volume",
      ]
        .filter(Boolean)
        .join(" · ");
    })
    .filter(Boolean);
  return (
    <Card
      icon={log.kind === "Workout" ? "layers" : "activity"}
      title={log.name}
      detail={[
        [
          dated ? displayDate(log.local_date) : null,
          log.local_time,
          log.kcal === null
            ? "Calories unreported"
            : fmt(log.kcal) + " kcal est.",
        ]
          .filter(Boolean)
          .join(" · "),
        ...summary,
        log.notes,
      ]
        .filter(Boolean)
        .join("\n")}
      onPress={() =>
        router.push({ pathname: "/session", params: { id: log.id } })
      }
    />
  );
}
export function MeasurementCard({
  row,
  showDate = false,
}: {
  row: Measurement;
  showDate?: boolean;
}) {
  return (
    <Button
      title={[
        showDate ? displayDate(row.local_date) : row.local_time,
        row.measurement_type,
        fmt(row.value) + " " + row.unit,
      ].join(" · ")}
      onPress={() =>
        router.push({ pathname: "/measurement", params: { id: row.id } })
      }
    />
  );
}

export function Journal({
  day,
  nutritionOnly = false,
}: {
  day: string;
  nutritionOnly?: boolean;
}) {
  const db = useSQLiteContext();
  useRefresh();
  const foods = db.getAllSync<Log>(
    "SELECT * FROM food_logs WHERE local_date=?",
    day,
  );
  const doses = db.getAllSync<Dose>(
    "SELECT * FROM supplement_logs WHERE local_date=?",
    day,
  );
  const hydration = hydrationForDay(db, day);
  const training = nutritionOnly ? [] : history(db, { day });
  const measurements = nutritionOnly
    ? []
    : db.getAllSync<Measurement>(
        "SELECT * FROM body_measurements WHERE local_date=?",
        day,
      );
  if (
    !hydration.length &&
    !foods.length &&
    !doses.length &&
    !training.length &&
    !measurements.length
  )
    return (
      <Card
        title="No entries yet"
        detail="Saved entries for this day appear here."
        icon="book-open"
      />
    );
  return (
    <>
      {[...foods, ...doses, ...training, ...measurements, ...hydration]
        .sort((a, b) => b.local_time.localeCompare(a.local_time))
        .map((l) =>
          "amount_ml" in l ? (
            <Card
              key={l.id}
              icon="droplet"
              title={fmt(l.amount_ml) + " mL"}
              detail={[l.local_time, "Hydration", l.notes]
                .filter(Boolean)
                .join(" · ")}
              onPress={() =>
                router.push({ pathname: "/hydration", params: { id: l.id } })
              }
            />
          ) : "measurement_type" in l ? (
            <MeasurementCard key={l.id} row={l} />
          ) : "entries" in l ? (
            <TrainingCard key={l.id} log={l} />
          ) : "dose" in l ? (
            <Card
              key={l.id}
              icon="droplet"
              title={l.kind + " · " + fmt(l.dose) + " g"}
              detail={[
                l.local_time,
                l.linked_id
                  ? "Linked to " + foods.find((f) => f.id === l.linked_id)?.name
                  : "Dose only",
                l.notes,
              ]
                .filter(Boolean)
                .join(" · ")}
              onPress={() =>
                router.push({ pathname: "/supplement", params: { id: l.id } })
              }
            />
          ) : (
            <Card
              key={l.id}
              icon="coffee"
              title={l.name}
              detail={[
                l.local_time,
                l.meal,
                fmt(l.quantity) + " " + l.unit,
                fmt(l.kcal) + " kcal",
                fmt(l.protein) + " g protein",
                l.notes,
              ]
                .filter(Boolean)
                .join(" · ")}
              onPress={() =>
                router.push({
                  pathname: l.source === "recipe" ? "/recipe-entry" : "/food",
                  params: { id: l.id },
                })
              }
            />
          ),
        )}
    </>
  );
}
export function AddButtons({ day }: { day: string }) {
  return (
    <View style={s.row}>
      {["food", "supplement"].map((k) => (
        <View key={k} style={{ flex: 1 }}>
          <Button
            primary={k === "food"}
            title={k === "food" ? "+ Food" : "+ Supplement"}
            onPress={() =>
              router.push({
                pathname: k === "food" ? "/food" : "/supplement",
                params: { day },
              })
            }
          />
        </View>
      ))}
    </View>
  );
}
