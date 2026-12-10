from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("recipes", views.RecipeViewSet, basename="recipe")
router.register("ingredients", views.IngredientViewSet, basename="ingredient")
router.register("diets", views.DietViewSet, basename="diet")
router.register("allergens", views.AllergenViewSet, basename="allergen")
router.register("favorites", views.FavoriteViewSet, basename="favorite")
router.register("reviews", views.ReviewViewSet, basename="review")
router.register("stock", views.StockViewSet, basename="stock")
router.register("planning/weeks", views.WeeklyPlanViewSet, basename="week")
router.register("planning/meals", views.PlannedMealViewSet, basename="meal")
router.register("shopping-lists", views.ShoppingListViewSet, basename="shoppinglist")
router.register("shopping-items", views.ShoppingListItemViewSet, basename="shoppingitem")

urlpatterns = [
    path("planning/today/", views.TodayMenuView.as_view()),
    path("", include(router.urls)),
]