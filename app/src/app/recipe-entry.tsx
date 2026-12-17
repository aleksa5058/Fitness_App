import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { useSQLiteContext } from "expo-sqlite";
import { View, Text } from "react-native";
import { Button, Input, Options, When, save, remove } from "../forms";
import { Page, s } from "../ui";
import {
  localKey,
  displayDate,
  parseDisplayDate,
  numberValue,
} from "../domain";
import { fmt, stamp, timeNow, totals, type Log } from "../food";
import {
  getRecipeEntry,
  getRecipes,
  logRecipe,
  recipeTotals,
  scaleIngredients,
} from "../recipes";
import {
  IngredientFields,
  ingredientDraft,
  enteredIngredients,
} from "../recipe-fields";
import { calorieHeadsUp } from "../reminders";

export default function RecipeLogEditor() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{
    id?: string;
    recipe?: string;
    day?: string;
  }>();
  const [old] = useState(() =>
    params.id
      ? db.getFirstSync<Log>(
          "SELECT * FROM food_logs WHERE id=? AND source='recipe'",
          params.id,
        )
      : null,
  );
  const [record] = useState(() => (old ? getRecipeEntry(db, old.id) : null));
  const [recipe] = useState(() =>
    !old && params.recipe ? getRecipes(db, params.recipe)[0] : undefined,
  );
  const [logId] = useState(() => old?.id ?? randomUUID());
  const [servings, setServings] = useState(String(old?.quantity ?? 1));
  const [day, setDay] = useState(
    displayDate(old?.local_date ?? params.day ?? localKey(new Date())),
  );
  const [time, setTime] = useState(old?.local_time ?? timeNow());
  const [meal, setMeal] = useState(old?.meal || "No label");
  const [notes, setNotes] = useState(old?.notes ?? "");
  const [rows, setRows] = useState(() => {
    if (old && record)
      return scaleIngredients(record.ingredients, 1 / old.quantity).map(
        ingredientDraft,
      );
    if (recipe)
      return scaleIngredients(recipe.ingredients, 1 / recipe.servings).map(
        ingredientDraft,
      );
    return [];
  });

  const name = old?.name ?? recipe?.name ?? "";
  let preview;
  try {
    const count = numberValue(servings);
    if (count > 0 && rows.length)
      preview = recipeTotals(scaleIngredients(enteredIngredients(rows), count));
  } catch {
    /* Amounts under edit may be incomplete. */
  }

  function submit() {
    const quantity = numberValue(servings);
    const when = stamp(parseDisplayDate(day) ?? "", time, old);
    const before = totals(db, when.local_date).kcal;
    logRecipe(
      db,
      {
        id: logId,
        name,
        quantity,
        meal: meal === "No label" ? "" : meal,
        notes,
        ...when,
      },
      record?.recipe_id ?? recipe?.id ?? null,
      scaleIngredients(enteredIngredients(rows), quantity),
    );
    calorieHeadsUp(db, when.local_date, before);
  }

  if (!name)
    return (
      <Page back title="Recipe unavailable">
        <Text style={s.sub}>This recipe or entry could not be found.</Text>
      </Page>
    );
  return (
    <Page back title={name} sub={old ? "Edit logged meal" : "Log a meal"}>
      <Input
        label="Servings to log"
        value={servings}
        set={setServings}
        numeric
      />
      <Text style={s.sub}>
        Amounts below are per serving. Changes here apply to this entry.
      </Text>
      <IngredientFields rows={rows} change={setRows} />
      {preview && (
        <View style={s.card}>
          <Text style={s.text}>
            {fmt(preview.kcal)} kcal · {fmt(preview.protein)} g protein
          </Text>
          <Text style={s.sub}>
            {fmt(preview.carbs)} g carbs · {fmt(preview.fat)} g fat
          </Text>
        </View>
      )}
      <When {...{ day, time, setDay, setTime }} />
      <Options
        items={["No label", "Breakfast", "Lunch", "Dinner", "Snack", "Other"]}
        current={meal}
        onChange={setMeal}
      />
      <Input label="Notes" value={notes} set={setNotes} limit={1000} />
      <Button
        title={old ? "Save changes" : "Log meal"}
        primary
        onPress={() => save(submit)}
      />
      {old && (
        <Button
          title="Delete meal entry"
          danger
          onPress={() =>
            remove(
              () => db.runSync("DELETE FROM food_logs WHERE id=?", old.id),
              "Delete this meal from your journal and nutrition totals?",
            )
          }
        />
      )}
    </Page>
  );
}
