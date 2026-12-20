from django.db import transaction
from django.db.models import Avg
from rest_framework import serializers

from .models import (
    Allergen, Diet, FavoriteRecipe, Ingredient, PlannedMeal, Recipe,
    RecipeIngredient, RecipeReview, ShoppingList, ShoppingListItem,
    UserIngredientStock, WeeklyPlan,
)


class DietSerializer(serializers.ModelSerializer):
    class Meta:
        model = Diet
        fields = ["id", "name"]


class AllergenSerializer(serializers.ModelSerializer):
    class Meta:
        model = Allergen
        fields = ["id", "name"]


class IngredientSerializer(serializers.ModelSerializer):
    class Meta:
        model = Ingredient
        fields = ["id", "name", "category"]


class RecipeIngredientSerializer(serializers.ModelSerializer):
    ingredient_name = serializers.CharField(source="ingredient.name", read_only=True)

    class Meta:
        model = RecipeIngredient
        fields = ["id", "ingredient", "ingredient_name", "quantity", "unit"]


class RecipeSerializer(serializers.ModelSerializer):
    recipe_ingredients = RecipeIngredientSerializer(many=True, required=False)
    average_rating = serializers.SerializerMethodField()
    is_favorite = serializers.SerializerMethodField()
    planned_dates = serializers.SerializerMethodField()

    class Meta:
        model = Recipe
        fields = [
            "id", "name", "image", "dish_type", "preparation_time", "calories",
            "instructions", "diets", "allergens", "recipe_ingredients",
            "average_rating", "is_favorite", "planned_dates", "created_at",
        ]

    def get_average_rating(self, obj):
        if hasattr(obj, "avg_rating"):
            avg = obj.avg_rating
        else:
            avg = obj.reviews.aggregate(a=Avg("rating"))["a"]
        return round(avg, 1) if avg else None

    def get_is_favorite(self, obj):
        favorite_ids = self.context.get("favorite_ids")
        if favorite_ids is not None:
            return obj.id in favorite_ids
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            return obj.favorites.filter(user=request.user).exists()
        return False
    def get_planned_dates(self, obj):
        # Dates a venir ou la recette est planifiee (None hors de la liste des recettes)
        planned = self.context.get("planned_dates")
        if planned is None:
            return None
        return planned.get(obj.id, [])

    def validate_recipe_ingredients(self, items):
        ids = [i["ingredient"].id for i in items]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("Un ingrédient est présent plusieurs fois.")
        if any(i["quantity"] <= 0 for i in items):
            raise serializers.ValidationError("Les quantités doivent être supérieures à 0.")
        return items
    def _save_ingredients(self, recipe, items):
        recipe.recipe_ingredients.all().delete()
        for item in items:
            RecipeIngredient.objects.create(recipe=recipe, **item)

    @transaction.atomic
    def create(self, validated_data):
        items = validated_data.pop("recipe_ingredients", [])
        diets = validated_data.pop("diets", [])
        allergens = validated_data.pop("allergens", [])
        recipe = Recipe.objects.create(**validated_data)
        recipe.diets.set(diets)
        recipe.allergens.set(allergens)
        self._save_ingredients(recipe, items)
        return recipe

    @transaction.atomic
    def update(self, instance, validated_data):
        items = validated_data.pop("recipe_ingredients", None)
        diets = validated_data.pop("diets", None)
        allergens = validated_data.pop("allergens", None)
        for k, v in validated_data.items():
            setattr(instance, k, v)
        instance.save()
        if diets is not None:
            instance.diets.set(diets)
        if allergens is not None:
            instance.allergens.set(allergens)
        if items is not None:
            self._save_ingredients(instance, items)
        return instance

class FavoriteSerializer(serializers.ModelSerializer):
    user = serializers.HiddenField(default=serializers.CurrentUserDefault())
    recipe_detail = RecipeSerializer(source="recipe", read_only=True)

    class Meta:
        model = FavoriteRecipe
        fields = ["id", "user", "recipe", "recipe_detail", "created_at"]


class ReviewSerializer(serializers.ModelSerializer):
    user = serializers.HiddenField(default=serializers.CurrentUserDefault())
    user_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = RecipeReview
        fields = ["id", "user", "recipe", "user_name", "rating", "comment", "created_at"]


class StockSerializer(serializers.ModelSerializer):
    user = serializers.HiddenField(default=serializers.CurrentUserDefault())
    ingredient_name = serializers.CharField(source="ingredient.name", read_only=True)

    class Meta:
        model = UserIngredientStock
        fields = ["id", "user", "ingredient", "ingredient_name", "quantity", "unit", "updated_at"]

class PlannedMealSerializer(serializers.ModelSerializer):
    recipe_detail = RecipeSerializer(source="recipe", read_only=True)
    meal_type_label = serializers.CharField(source="get_meal_type_display", read_only=True)

    class Meta:
        model = PlannedMeal
        fields = ["id", "weekly_plan", "recipe", "recipe_detail", "date",
                  "meal_type", "meal_type_label"]
        validators = []  # le conflit de creneau est gere dans validate()

    def validate_weekly_plan(self, plan):
        if plan.user != self.context["request"].user:
            raise serializers.ValidationError("Planning introuvable.")
        return plan

    def validate(self, data):
        inst = self.instance
        plan = data.get("weekly_plan") or getattr(inst, "weekly_plan", None)
        date = data.get("date") or getattr(inst, "date", None)
        meal_type = data.get("meal_type") or getattr(inst, "meal_type", None)
        if plan and date and not (plan.start_date <= date <= plan.end_date):
            raise serializers.ValidationError("La date est hors de la semaine du planning.")
        if plan and date and meal_type:
            clash = PlannedMeal.objects.filter(weekly_plan=plan, date=date, meal_type=meal_type)
            if inst:
                clash = clash.exclude(pk=inst.pk)
            existing = clash.select_related("recipe").first()
            if existing:
                raise serializers.ValidationError(
                    f"Ce créneau est déjà occupé par « {existing.recipe.name} »."
                )
        return data


class BulkPlannedMealSerializer(serializers.Serializer):
    weekly_plan = serializers.PrimaryKeyRelatedField(queryset=WeeklyPlan.objects.all())
    recipe = serializers.PrimaryKeyRelatedField(queryset=Recipe.objects.all())
    meal_type = serializers.ChoiceField(choices=PlannedMeal.MEAL_TYPES)
    dates = serializers.ListField(
        child=serializers.DateField(), allow_empty=False, max_length=31
    )
    on_conflict = serializers.ChoiceField(choices=["fail", "skip", "replace"], default="fail")

    def validate_weekly_plan(self, plan):
        if plan.user != self.context["request"].user:
            raise serializers.ValidationError("Planning introuvable.")
        return plan

    def validate(self, data):
        plan = data["weekly_plan"]
        outside = [
            d.isoformat() for d in data["dates"]
            if not (plan.start_date <= d <= plan.end_date)
        ]
        if outside:
            raise serializers.ValidationError(
                {"dates": "Dates hors de la semaine du planning : " + ", ".join(outside) + "."}
            )
        return data


class WeeklyPlanSerializer(serializers.ModelSerializer):
    user = serializers.HiddenField(default=serializers.CurrentUserDefault())
    planned_meals = PlannedMealSerializer(many=True, read_only=True)

    class Meta:
        model = WeeklyPlan
        fields = ["id", "user", "start_date", "end_date", "planned_meals", "created_at"]

    def validate(self, data):
        start = data.get("start_date", getattr(self.instance, "start_date", None))
        end = data.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError("end_date doit être après start_date.")
        return data


class ShoppingListItemSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()

    class Meta:
        model = ShoppingListItem
        fields = ["id", "shopping_list", "ingredient", "custom_name", "name",
                  "quantity", "unit", "is_checked"]

    def get_name(self, obj):
        return obj.custom_name or (obj.ingredient.name if obj.ingredient else "")

    def validate_shopping_list(self, sl):
        if sl.user != self.context["request"].user:
            raise serializers.ValidationError("Liste introuvable.")
        return sl

    def validate(self, data):
        if not data.get("ingredient") and not data.get("custom_name") and not self.instance:
            raise serializers.ValidationError("Indiquez un ingrédient ou un nom.")
        return data


class ShoppingListSerializer(serializers.ModelSerializer):
    items = ShoppingListItemSerializer(many=True, read_only=True)

    class Meta:
        model = ShoppingList
        fields = ["id", "items", "created_at"]