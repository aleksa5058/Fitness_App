import { useState } from "react";
import { Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { Button, Input, displayName } from "./forms";
import { type Food, fmt } from "./food";
import { numberValue } from "./domain";
import { Action, Card, s } from "./ui";
import { ingredientFromFood, type Ingredient } from "./recipes";

export type IngredientDraft = { key: string; item: Ingredient; amount: string };
export function ingredientDraft(item: Ingredient): IngredientDraft {
  const value = String(item.quantity);
  const pieces = value.split("e-");
  const amount =
    pieces.length === 1
      ? value
      : "0." + "0".repeat(Number(pieces[1]) - 1) + pieces[0].replace(".", "");
  return { key: randomUUID(), item, amount };
}
export function enteredIngredients(rows: IngredientDraft[]) {
  return rows.map(({ item, amount }) => ({
    ...item,
    quantity: numberValue(amount),
  }));
}

export function IngredientFields({
  rows,
  change,
}: {
  rows: IngredientDraft[];
  change: (rows: IngredientDraft[]) => void;
}) {
  const db = useSQLiteContext();
  const [adding, setAdding] = useState(false);
  const [query, search] = useState("");
  const matches = adding
    ? db.getAllSync<Food>(
        "SELECT * FROM food_definitions WHERE instr(lower(name||' '||brand),lower(?)) ORDER BY name COLLATE NOCASE LIMIT 20",
        query.trim(),
      )
    : [];
  return (
    <>
      {rows.map((row, index) => (
        <View key={row.key} style={[s.card, { gap: 12 }]}>
          <View style={s.row}>
            <Text style={[s.text, { flex: 1 }]}>{row.item.name}</Text>
            <Action
              icon="x"
              label={"Remove " + row.item.name}
              onPress={() =>
                change(rows.filter((item) => item.key !== row.key))
              }
            />
          </View>
          <Input
            label={"Amount (" + row.item.unit + ")"}
            value={row.amount}
            numeric
            set={(amount) =>
              change(
                rows.map((item, i) =>
                  i === index ? { ...item, amount } : item,
                ),
              )
            }
          />
        </View>
      ))}
      {adding ? (
        <View style={s.card}>
          <Input
            label="Search food library"
            value={query}
            set={search}
            hint="Food name or brand"
          />
          {matches.map((food) => (
            <Card
              key={food.id}
              icon="plus"
              title={displayName(food)}
              detail={
                fmt(food.kcal) + " kcal per " + food.basis + " " + food.unit
              }
              onPress={() => {
                change([...rows, ingredientDraft(ingredientFromFood(food))]);
                setAdding(false);
                search("");
              }}
            />
          ))}
          {!matches.length && (
            <Text style={s.sub}>No foods match this search.</Text>
          )}
          <Button title="Close food picker" onPress={() => setAdding(false)} />
        </View>
      ) : (
        <Button title="+ Add ingredient" onPress={() => setAdding(true)} />
      )}
    </>
  );
}
