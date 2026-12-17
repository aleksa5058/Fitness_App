import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Text, View } from "react-native";
import { Button, Input, useRefresh } from "../forms";
import { Page, Action, s } from "../ui";
import { fmt } from "../food";
import { getRecipes, recipeTotals } from "../recipes";

export default function Recipes() {
  const db = useSQLiteContext();
  useRefresh();
  const { day } = useLocalSearchParams<{ day?: string }>();
  const [query, search] = useState("");
  const recipes = getRecipes(db).filter((recipe) =>
    recipe.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Page back title="Recipes">
      <Button
        title="+ New recipe"
        primary
        onPress={() => router.push("/recipe")}
      />
      <Input label="Find a recipe" value={query} set={search} />
      {!recipes.length && (
        <Text style={s.sub}>
          {query
            ? "No recipes match this search."
            : "Combine foods from your library into a reusable meal."}
        </Text>
      )}
      {recipes.map((recipe) => {
        const totals = recipeTotals(recipe.ingredients);
        return (
          <View style={s.card} key={recipe.id}>
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.text}>{recipe.name}</Text>
                <Text style={s.sub}>
                  {fmt(totals.kcal / recipe.servings)} kcal ·{" "}
                  {fmt(totals.protein / recipe.servings)} g protein per serving
                </Text>
              </View>
              <Action
                icon="edit-2"
                label={"Edit " + recipe.name}
                onPress={() =>
                  router.push({
                    pathname: "/recipe",
                    params: { id: recipe.id },
                  })
                }
              />
            </View>
            <Button
              title="Log recipe"
              onPress={() =>
                router.push({
                  pathname: "/recipe-entry",
                  params: { recipe: recipe.id, ...(day ? { day } : {}) },
                })
              }
            />
          </View>
        );
      })}
    </Page>
  );
}
