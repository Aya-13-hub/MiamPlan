
const API_URL = "https://www.themealdb.com/api/json/v1/1";

export async function fetchRealRecipes() {
  const letters = "abcdefghijklmnopqrstuvwxyz".split("");

  const responses = await Promise.all(
    letters.map(async (letter) => {
      try {
        const response = await fetch(
          `${API_URL}/search.php?f=${letter}`
        );

        if (!response.ok) return [];

        const data = await response.json();
        return data.meals || [];
      } catch (error) {
        console.error("Erreur de chargement :", error);
        return [];
      }
    })
  );

  const meals = responses.flat();

  return meals.map((meal) => {
    const ingredients = [];

    for (let i = 1; i <= 20; i++) {
      const ingredient = meal[`strIngredient${i}`]?.trim();
      const measure = meal[`strMeasure${i}`]?.trim();

      if (ingredient) {
        ingredients.push({
          name: ingredient,
          quantity: measure || ""
        });
      }
    }

    return {
      id: meal.idMeal,
      name: meal.strMeal,
      title: meal.strMeal,
      category: meal.strCategory,
      image: meal.strMealThumb,
      ingredients,
      instructions: meal.strInstructions,
      calories: null,
      carbohydrates: null,
      proteins: null
    };
  });
}
