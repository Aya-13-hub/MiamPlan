from django.contrib import admin

from .models import (
    Allergen, Diet, FavoriteRecipe, Ingredient, PlannedMeal, Recipe,
    RecipeIngredient, RecipeReview, ShoppingList, ShoppingListItem,
    UserIngredientStock, WeeklyPlan,
)

for model in (
    Allergen, Diet, FavoriteRecipe, Ingredient, PlannedMeal, Recipe,
    RecipeIngredient, RecipeReview, ShoppingList, ShoppingListItem,
    UserIngredientStock, WeeklyPlan,
):
    admin.site.register(model)