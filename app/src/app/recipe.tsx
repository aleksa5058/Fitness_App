import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { useSQLiteContext } from "expo-sqlite";
import { Text } from "react-native";
import { Button, Input, remove, save } from "../forms";
import { Page, s } from "../ui";
import { numberValue } from "../domain";
import { fmt } from "../food";
import { getRecipes, recipeTotals, saveRecipe } from "../recipes";
import {
  IngredientFields,
  ingredientDraft,
  enteredIngredients,
} from "../recipe-fields";

export default function RecipeEditor() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [old] = useState(() => (id ? getRecipes(db, id)[0] : undefined));
  const [recipeId] = useState(() => old?.id ?? randomUUID());
  const [name, setName] = useState(old?.name ?? "");
  const [servings, setServings] = useState(String(old?.servings ?? 1));
  const [rows, setRows] = useState(
    () => old?.ingredients.map(ingredientDraft) ?? [],
  );
  let preview = "";
  try {
    const count = numberValue(servings);
    if (count > 0 && rows.length) {
      const total = recipeTotals(enteredIngredients(rows));
      preview =
        fmt(total.kcal / count) +
        " kcal · " +
        fmt(total.protein / count) +
        " g protein per serving";
    }
  } catch {
    /* Leave the preview blank while a quantity is being entered. */
  }

  return (
    <Page back title={old ? "Edit recipe" : "New recipe"}>
      <Input label="Recipe name" value={name} set={setName} />
      <Input
        label="Servings in this recipe"
        value={servings}
        numeric
        set={setServings}
      />
      <Text style={s.sub}>Enter ingredient amounts for the whole recipe.</Text>
      <IngredientFields rows={rows} change={setRows} />
      {!!preview && <Text style={s.text}>{preview}</Text>}
      <Button
        title="Save recipe"
        primary
        onPress={() =>
          save(() =>
            saveRecipe(db, {
              id: recipeId,
              name,
              servings: numberValue(servings),
              ingredients: enteredIngredients(rows),
            }),
          )
        }
      />
      {old && (
        <Button
          title="Delete recipe"
          danger
          onPress={() =>
            remove(
              () => db.runSync("DELETE FROM recipes WHERE id=?", old.id),
              "Delete this saved recipe? Previously logged meals stay in your history.",
            )
          }
        />
      )}
    </Page>
  );
}
