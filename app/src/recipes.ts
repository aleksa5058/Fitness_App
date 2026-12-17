import type { SQLiteDatabase as DB } from "expo-sqlite";
import {
  check,
  keys,
  portion,
  putLog,
  type Food,
  type Log,
  type Values,
} from "./food.ts";

export type Ingredient = Values & {
  food_id: string;
  name: string;
  basis: number;
  unit: string;
  quantity: number;
};
export type Recipe = {
  id: string;
  name: string;
  servings: number;
  ingredients: Ingredient[];
};
export type RecipeEntry = {
  food_log_id: string;
  recipe_id: string | null;
  ingredients: Ingredient[];
};

function numberInRange(value: unknown, positive = false): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1e9 &&
    (!positive || value > 0)
  );
}

export function validIngredients(value: unknown): value is Ingredient[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (row) =>
        row &&
        typeof row === "object" &&
        Object.keys(row).length === 9 &&
        typeof row.food_id === "string" &&
        row.food_id.trim() &&
        row.food_id.length <= 512 &&
        typeof row.name === "string" &&
        row.name.trim() &&
        row.name.length <= 512 &&
        ["g", "ml", "serving"].includes(row.unit) &&
        numberInRange(row.quantity, true) &&
        numberInRange(row.basis, true) &&
        keys.every((key) => numberInRange(row[key])),
    )
  );
}

export function ingredientFromFood(food: Food): Ingredient {
  return {
    food_id: food.id,
    name: [food.name, food.brand].filter(Boolean).join(" · "),
    basis: food.basis,
    unit: food.unit,
    quantity: food.basis,
    kcal: food.kcal,
    protein: food.protein,
    carbs: food.carbs,
    fat: food.fat,
  };
}

export function recipeTotals(ingredients: Ingredient[]): Values {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const ingredient of ingredients) {
    const values = portion(ingredient, ingredient.quantity, ingredient.basis);
    for (const key of keys) total[key] += values[key];
  }
  return total;
}

export function scaleIngredients(
  ingredients: Ingredient[],
  factor: number,
): Ingredient[] {
  return ingredients.map((item) => ({
    ...item,
    quantity: item.quantity * factor,
  }));
}

export function getRecipes(db: DB, id?: string): Recipe[] {
  return db
    .getAllSync<
      Omit<Recipe, "ingredients"> & { ingredients: string }
    >("SELECT * FROM recipes" + (id ? " WHERE id=?" : "") + " ORDER BY name COLLATE NOCASE", ...(id ? [id] : []))
    .map((row) => ({
      ...row,
      ingredients: JSON.parse(row.ingredients) as Ingredient[],
    }));
}

export function saveRecipe(db: DB, recipe: Recipe) {
  const name = recipe.name.trim();
  if (!name) throw Error("Enter a recipe name.");
  const servings = check(recipe.servings, true);
  if (!validIngredients(recipe.ingredients))
    throw Error(
      "Add at least one food and enter a positive amount for each ingredient.",
    );
  const total = recipeTotals(recipe.ingredients);
  keys.forEach((key) => check(total[key]));
  db.runSync(
    `INSERT INTO recipes VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET
     name=excluded.name, servings=excluded.servings, ingredients=excluded.ingredients`,
    recipe.id,
    name,
    servings,
    JSON.stringify(recipe.ingredients),
  );
}

export function getRecipeEntry(db: DB, id: string): RecipeEntry | null {
  const row = db.getFirstSync<
    Omit<RecipeEntry, "ingredients"> & { ingredients: string }
  >("SELECT * FROM recipe_entries WHERE food_log_id=?", id);
  return row
    ? { ...row, ingredients: JSON.parse(row.ingredients) as Ingredient[] }
    : null;
}

export function logRecipe(
  db: DB,
  log: Omit<Log, keyof Values | "source" | "food_id" | "unit">,
  recipeId: string | null,
  ingredients: Ingredient[],
) {
  if (!validIngredients(ingredients))
    throw Error("Enter a positive amount for each ingredient.");
  db.withTransactionSync(() => {
    putLog(db, {
      ...log,
      ...recipeTotals(ingredients),
      food_id: null,
      source: "recipe",
      unit: "serving",
    });
    db.runSync(
      `INSERT INTO recipe_entries VALUES(?,?,?) ON CONFLICT(food_log_id) DO UPDATE SET
       recipe_id=excluded.recipe_id,ingredients=excluded.ingredients`,
      log.id,
      recipeId,
      JSON.stringify(ingredients),
    );
  });
}
