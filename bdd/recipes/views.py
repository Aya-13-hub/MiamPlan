from datetime import date as date_cls
from collections import defaultdict
from decimal import Decimal
from django.utils import timezone
from django.db import transaction
from rest_framework.decorators import action
from rest_framework import mixins, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import SAFE_METHODS, AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Allergen, Diet, FavoriteRecipe, Ingredient, PlannedMeal, Recipe,
    RecipeReview, ShoppingList, ShoppingListItem, UserIngredientStock, WeeklyPlan,
)
from .serializers import (
    AllergenSerializer, DietSerializer, FavoriteSerializer, IngredientSerializer,
    PlannedMealSerializer, RecipeSerializer, ReviewSerializer,
    ShoppingListItemSerializer, ShoppingListSerializer, StockSerializer,
    WeeklyPlanSerializer,
)


def _int_param(params, key):
    """Lit un paramètre d'URL entier ; renvoie None s'il est absent."""
    value = params.get(key)
    if value in (None, ""):
        return None
    try:
        return int(value)
    except ValueError:
        raise ValidationError({key: "Doit être un nombre entier."})


class PublicReadAdminWrite(viewsets.ModelViewSet):
    """Lecture publique, écriture réservée aux admins."""

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [AllowAny()]
        return [IsAdminUser()]


class DietViewSet(PublicReadAdminWrite):
    queryset = Diet.objects.all().order_by("name")
    serializer_class = DietSerializer


class AllergenViewSet(PublicReadAdminWrite):
    queryset = Allergen.objects.all().order_by("name")
    serializer_class = AllergenSerializer


class IngredientViewSet(PublicReadAdminWrite):
    queryset = Ingredient.objects.all().order_by("name")
    serializer_class = IngredientSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        q = self.request.query_params.get("q")
        category = self.request.query_params.get("category")
        if q:
            qs = qs.filter(name__icontains=q)
        if category:
            qs = qs.filter(category=category)
        return qs


class RecipeViewSet(PublicReadAdminWrite):
    serializer_class = RecipeSerializer

    def get_queryset(self):
        qs = (
            Recipe.objects.all()
            .prefetch_related("diets", "allergens", "recipe_ingredients__ingredient")
            .order_by("-created_at")
        )
        p = self.request.query_params
        if p.get("q"):
            qs = qs.filter(name__icontains=p["q"])
        if p.get("dish_type"):
            qs = qs.filter(dish_type=p["dish_type"])
        diet = _int_param(p, "diet")
        if diet is not None:
            qs = qs.filter(diets__id=diet)
        allergen = _int_param(p, "exclude_allergen")
        if allergen is not None:
            qs = qs.exclude(allergens__id=allergen)
        max_time = _int_param(p, "max_time")
        if max_time is not None:
            qs = qs.filter(preparation_time__lte=max_time)
        return qs.distinct()

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class OwnedViewSet(viewsets.ModelViewSet):
    """Chaque utilisateur ne voit et ne modifie que ses propres données."""
    permission_classes = [IsAuthenticated]
    user_field = "user"

    def get_queryset(self):
        return super().get_queryset().filter(**{self.user_field: self.request.user})

    def perform_create(self, serializer):
        serializer.save(**{self.user_field: self.request.user})


class FavoriteViewSet(mixins.ListModelMixin, mixins.CreateModelMixin,
                      mixins.DestroyModelMixin, viewsets.GenericViewSet):
    queryset = FavoriteRecipe.objects.select_related("recipe")
    serializer_class = FavoriteSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return super().get_queryset().filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class ReviewViewSet(OwnedViewSet):
    queryset = RecipeReview.objects.select_related("user")
    serializer_class = ReviewSerializer

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_queryset(self):
        qs = RecipeReview.objects.select_related("user")
        recipe = _int_param(self.request.query_params, "recipe")
        if recipe is not None:
            qs = qs.filter(recipe_id=recipe)
        if self.request.method not in SAFE_METHODS:
            qs = qs.filter(user=self.request.user)
        return qs


class StockViewSet(OwnedViewSet):
    queryset = UserIngredientStock.objects.select_related("ingredient")
    serializer_class = StockSerializer


class WeeklyPlanViewSet(OwnedViewSet):
    queryset = WeeklyPlan.objects.prefetch_related("planned_meals__recipe").order_by("-start_date")
    serializer_class = WeeklyPlanSerializer

    @action(detail=True, methods=["post"], url_path="shopping-list")
    def shopping_list(self, request, pk=None):
        """Crée une liste de courses : ingrédients du planning moins le stock."""
        plan = self.get_object()

        # (id de l'ingrédient, unité) -> quantité totale nécessaire
        needs = defaultdict(Decimal)
        meals = plan.planned_meals.select_related("recipe").prefetch_related(
            "recipe__recipe_ingredients"
        )
        for meal in meals:
            for ri in meal.recipe.recipe_ingredients.all():
                needs[(ri.ingredient_id, ri.unit)] += ri.quantity

        if not needs:
            return Response({"detail": "Ce planning ne contient aucun repas."}, status=400)

        stock = {
            (s.ingredient_id, s.unit): s.quantity
            for s in UserIngredientStock.objects.filter(user=request.user)
        }

        with transaction.atomic():
            shopping = ShoppingList.objects.create(user=request.user)
            for (ingredient_id, unit), qty in sorted(needs.items()):
                missing = qty - stock.get((ingredient_id, unit), Decimal("0"))
                if missing > 0:
                    ShoppingListItem.objects.create(
                        shopping_list=shopping,
                        ingredient_id=ingredient_id,
                        quantity=missing,
                        unit=unit,
                    )

        data = ShoppingListSerializer(shopping, context={"request": request}).data
        return Response(data, status=201)


class PlannedMealViewSet(viewsets.ModelViewSet):
    queryset = PlannedMeal.objects.select_related("recipe", "weekly_plan")
    serializer_class = PlannedMealSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return super().get_queryset().filter(weekly_plan__user=self.request.user)


class TodayMenuView(APIView):
    """SCRUM-29 : menu quotidien. GET /api/planning/today/?date=2026-11-26"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        raw = request.query_params.get("date")
        try:
            day = date_cls.fromisoformat(raw) if raw else timezone.localdate()
        except ValueError:
            return Response({"detail": "Format de date invalide (AAAA-MM-JJ)."}, status=400)

        meals = (
            PlannedMeal.objects.filter(weekly_plan__user=request.user, date=day)
            .select_related("recipe")
            .order_by("meal_type")
        )
        data = PlannedMealSerializer(meals, many=True, context={"request": request}).data
        return Response({"date": day.isoformat(), "meals": data})


class ShoppingListViewSet(OwnedViewSet):
    queryset = ShoppingList.objects.prefetch_related("items__ingredient").order_by("-created_at")
    serializer_class = ShoppingListSerializer


class ShoppingListItemViewSet(viewsets.ModelViewSet):
    queryset = ShoppingListItem.objects.select_related("ingredient", "shopping_list")
    serializer_class = ShoppingListItemSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return super().get_queryset().filter(shopping_list__user=self.request.user)