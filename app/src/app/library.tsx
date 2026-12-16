import { useSQLiteContext } from "expo-sqlite";
import { Text, View, TextInput } from "react-native";
import { useState } from "react";
import { Page, s, muted } from "../ui";
type Food = {
  id: string;
  name: string;
  basis: number;
  unit: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};
export default function Library() {
  const [q, set] = useState("");
  const foods = useSQLiteContext().getAllSync<Food>(
    "SELECT * FROM food_definitions WHERE instr(lower(name),lower(?))>0 ORDER BY name",
    q.trim(),
  );
  return (
    <Page back title="Food library" sub="Approximate nutritional values">
      <TextInput
        accessibilityLabel="Search foods"
        value={q}
        onChangeText={set}
        style={s.input}
        placeholder="Search foods"
        placeholderTextColor={muted}
      />
      <Text style={s.label}>
        {foods.length === 0 ? "No matching foods" : foods.length + " results"}
      </Text>
      {foods.map((f) => (
        <View key={f.id} style={s.card}>
          <Text style={s.text}>{f.name}</Text>
          <Text style={[s.text, { color: "#90D4B4" }]}>
            {f.kcal} kcal per {f.basis} {f.unit}
          </Text>
          <Text style={s.sub}>
            {f.protein} g protein · {f.carbs} g carbs · {f.fat} g fat
          </Text>
        </View>
      ))}
    </Page>
  );
}
