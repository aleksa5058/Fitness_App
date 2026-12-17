import { hydrationTotal } from "../../hydration";
import { useState } from "react";
import { Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { router } from "expo-router";
import { Page, Card, Action, s, useToday, dayLabel, mint } from "../../ui";
import { AddButtons, Journal, useRefresh } from "../../forms";
import { totals, fmt } from "../../food";
import { shift, localKey } from "../../domain";
import { goals } from "../../database";
export default function Nutrition() {
  useRefresh();
  const db = useSQLiteContext(),
    today = useToday();
  const [date, set] = useState<Date | null>(null);
  const d = date ?? today,
    day = localKey(d),
    v = totals(db, day),
    g = goals(db);
  const n = db.getFirstSync<{ n: number }>(
    "SELECT count(*) n FROM food_definitions",
  )!.n;
  return (
    <Page title="Nutrition" calendar>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Action
          label="Previous day"
          icon="chevron-left"
          onPress={() => set(shift(d, -1))}
        />
        <Text
          onPress={() => set(null)}
          style={[s.text, { textAlign: "center", flex: 1 }]}
        >
          {dayLabel(d)}
          {day !== localKey(today) && (
            <Text style={{ color: mint }}>{"\nReturn to today"}</Text>
          )}
        </Text>
        <Action
          label="Next day"
          icon="chevron-right"
          onPress={() => set(shift(d, 1))}
        />
      </View>
      <View style={s.card}>
        <Text style={s.sub}>Consumed</Text>
        <Text style={s.title}>
          {fmt(v.kcal)}{" "}
          <Text style={s.sub}>
            {g.calories ? "/ " + g.calories + " " : ""}kcal
          </Text>
        </Text>
        <View style={s.row}>
          {(["protein", "carbs", "fat"] as const).map((k) => (
            <View key={k} style={{ flex: 1 }}>
              <Text style={s.label}>{k}</Text>
              <Text style={[s.text, { color: "#9BDDBD" }]}>
                {fmt(v[k])}
                {k === "protein" && g.protein ? " / " + g.protein : ""} g
              </Text>
            </View>
          ))}
        </View>
      </View>
      <AddButtons day={day} />
      <Card
        title="Recipes"
        icon="book-open"
        detail="Create a recipe or log a saved meal"
        onPress={() => router.push({ pathname: "/recipes", params: { day } })}
      />
      <Card
        title={fmt(hydrationTotal(db, day)) + " mL hydration"}
        detail="Tap to log a drink"
        icon="droplet"
        onPress={() => router.push({ pathname: "/hydration", params: { day } })}
      />
      <Card
        title="Food library"
        detail={n + " foods · Search, create or edit"}
        icon="book"
        onPress={() => router.push({ pathname: "/library", params: { day } })}
      />
      <Text style={s.label}>Daily journal</Text>
      <Journal nutritionOnly day={day} />
    </Page>
  );
}
