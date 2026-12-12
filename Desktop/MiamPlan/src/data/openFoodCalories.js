const DATA_URL =
  "https://raw.githubusercontent.com/chpalitom09-bot/Open-food-calories/main/data/Open-food-calories.json";

let databasePromise;

export async function loadFoodNutritionDatabase() {
  if (!databasePromise) {
    databasePromise = fetch(DATA_URL)
      .then((response) => {
        if (!response.ok) throw new Error("Base nutritionnelle indisponible");
        return response.json();
      })
      .then((items) => {
        if (!Array.isArray(items)) throw new Error("Format nutritionnel invalide");
        return items;
      })
      .catch((error) => {
        databasePromise = null;
        throw error;
      });
  }
  return databasePromise;
}

const normalize = (value = "") =>
  value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

function findFood(name, foods) {
  const query = normalize(name);
  if (!query) return null;
  const exact = foods.find((food) =>
    normalize(food.name?.fr) === query || normalize(food.name?.en) === query
  );
  if (exact) return exact;

  const words = query.split(" ").filter((word) => word.length > 2);
  if (!words.length) return null;
  return foods.find((food) => {
    const candidate = normalize(food.name?.fr || food.name?.en);
    return candidate === query ||
      (words.length >= 2 && words.every((word) => candidate.includes(word)));
  }) || null;
}

function quantityInGrams(ingredient) {
  const quantity = Number(ingredient.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  const unit = normalize(ingredient.unit || "");
  if (!unit || unit === "g" || unit === "grammes" || unit === "gramme") return quantity;
  if (["unite", "unites", "piece", "pieces", "pcs"].includes(unit)) {
    const gramsPerUnit = Number(ingredient.gramsPerUnit);
    return Number.isFinite(gramsPerUnit) && gramsPerUnit > 0 ? quantity * gramsPerUnit : null;
  }
  if (unit === "kg" || unit === "kilogrammes") return quantity * 1000;
  if (unit === "ml" || unit === "millilitres") return quantity;
  if (unit === "l" || unit === "litre" || unit === "litres") return quantity * 1000;
  return null;
}

export function calculateRecipeNutrition(recipe, foods) {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let matched = 0;
  let measured = 0;

  for (const ingredient of recipe.ingredients || []) {
    const food = findFood(ingredient.name, foods);
    const grams = quantityInGrams(ingredient);
    if (!food || grams == null) continue;
    measured += 1;
    if (typeof food.kcal_per_100g === "number") {
      calories += food.kcal_per_100g * grams / 100;
      matched += 1;
    }
    if (typeof food.protein_g === "number") protein += food.protein_g * grams / 100;
    if (typeof food.carbs_g === "number") carbs += food.carbs_g * grams / 100;
    if (typeof food.fat_g === "number") fat += food.fat_g * grams / 100;
  }

  const servings = Math.max(1, Number(recipe.servings) || 1);
  if (!matched) return null;
  return {
    calories: Math.round(calories / servings),
    protein: Math.round((protein / servings) * 10) / 10,
    carbs: Math.round((carbs / servings) * 10) / 10,
    fat: Math.round((fat / servings) * 10) / 10,
    matchedIngredients: matched,
    measuredIngredients: measured,
    note: "Calcul estimatif à partir des ingrédients reconnus (par portion)"
  };
}
