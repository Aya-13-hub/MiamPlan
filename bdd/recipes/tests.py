from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import (
    Ingredient, PlannedMeal, Recipe, RecipeIngredient, ShoppingList,
    UserIngredientStock, WeeklyPlan,
)

User = get_user_model()


def make_user(email="user@example.com", **extra):
    return User.objects.create_user(
        username=email, email=email, password="MotDePasse!2026", full_name="T", **extra
    )


def make_recipe(name="Soupe", ingredients=()):
    recipe = Recipe.objects.create(
        name=name, dish_type="plat", preparation_time=20, calories=300, instructions="..."
    )
    for ingredient, qty, unit in ingredients:
        RecipeIngredient.objects.create(
            recipe=recipe, ingredient=ingredient, quantity=qty, unit=unit
        )
    return recipe


def make_plan(user, start=None):
    today = timezone.localdate()
    start = start or (today - timedelta(days=today.weekday()))
    return WeeklyPlan.objects.create(
        user=user, start_date=start, end_date=start + timedelta(days=6)
    )


class TodayMenuTests(APITestCase):
    def setUp(self):
        self.user = make_user()
        self.client.force_authenticate(self.user)
        self.recipe = make_recipe()
        self.plan = make_plan(self.user)
        self.today = timezone.localdate()

    def test_requires_authentication(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/planning/today/").status_code, 401)

    def test_empty_day(self):
        r = self.client.get("/api/planning/today/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["meals"], [])

    def test_returns_meals_of_the_day(self):
        PlannedMeal.objects.create(
            weekly_plan=self.plan, recipe=self.recipe, date=self.today, meal_type="dejeuner"
        )
        r = self.client.get("/api/planning/today/")
        self.assertEqual(len(r.data["meals"]), 1)
        self.assertEqual(r.data["meals"][0]["recipe_detail"]["name"], "Soupe")

    def test_date_parameter(self):
        day = self.plan.start_date
        PlannedMeal.objects.create(
            weekly_plan=self.plan, recipe=self.recipe, date=day, meal_type="diner"
        )
        r = self.client.get(f"/api/planning/today/?date={day.isoformat()}")
        self.assertEqual(r.data["date"], day.isoformat())
        self.assertEqual(len(r.data["meals"]), 1)

    def test_invalid_date(self):
        r = self.client.get("/api/planning/today/?date=pas-une-date")
        self.assertEqual(r.status_code, 400)

    def test_does_not_leak_other_users_meals(self):
        other_plan = make_plan(make_user("other@example.com"))
        PlannedMeal.objects.create(
            weekly_plan=other_plan, recipe=self.recipe, date=self.today, meal_type="dejeuner"
        )
        r = self.client.get("/api/planning/today/")
        self.assertEqual(r.data["meals"], [])


class PlannedMealTests(APITestCase):
    def setUp(self):
        self.user = make_user()
        self.client.force_authenticate(self.user)
        self.recipe = make_recipe()
        self.plan = make_plan(self.user)

    def test_create_meal(self):
        r = self.client.post("/api/planning/meals/", {
            "weekly_plan": self.plan.id, "recipe": self.recipe.id,
            "date": self.plan.start_date.isoformat(), "meal_type": "dejeuner",
        })
        self.assertEqual(r.status_code, 201)

    def test_date_outside_week_is_rejected(self):
        r = self.client.post("/api/planning/meals/", {
            "weekly_plan": self.plan.id, "recipe": self.recipe.id,
            "date": (self.plan.end_date + timedelta(days=1)).isoformat(),
            "meal_type": "dejeuner",
        })
        self.assertEqual(r.status_code, 400)

    def test_slot_cannot_be_used_twice(self):
        payload = {
            "weekly_plan": self.plan.id, "recipe": self.recipe.id,
            "date": self.plan.start_date.isoformat(), "meal_type": "diner",
        }
        self.assertEqual(self.client.post("/api/planning/meals/", payload).status_code, 201)
        self.assertEqual(self.client.post("/api/planning/meals/", payload).status_code, 400)

    def test_cannot_use_other_users_plan(self):
        other_plan = make_plan(make_user("other@example.com"))
        r = self.client.post("/api/planning/meals/", {
            "weekly_plan": other_plan.id, "recipe": self.recipe.id,
            "date": other_plan.start_date.isoformat(), "meal_type": "dejeuner",
        })
        self.assertEqual(r.status_code, 400)


class WeeklyPlanTests(APITestCase):
    def setUp(self):
        self.user = make_user()
        self.client.force_authenticate(self.user)

    def test_end_before_start_is_rejected(self):
        r = self.client.post("/api/planning/weeks/", {
            "start_date": "2026-12-14", "end_date": "2026-12-10",
        })
        self.assertEqual(r.status_code, 400)

    def test_only_own_plans_are_listed(self):
        make_plan(self.user)
        make_plan(make_user("other@example.com"))
        r = self.client.get("/api/planning/weeks/")
        self.assertEqual(r.status_code, 200)
        results = r.data["results"] if isinstance(r.data, dict) else r.data
        self.assertEqual(len(results), 1)


class ShoppingListTests(APITestCase):
    def setUp(self):
        self.user = make_user()
        self.client.force_authenticate(self.user)
        self.flour = Ingredient.objects.create(name="Farine")
        self.milk = Ingredient.objects.create(name="Lait")
        self.recipe = make_recipe("Crêpes", [(self.flour, 300, "g"), (self.milk, 500, "ml")])
        self.plan = make_plan(self.user)

    def _url(self):
        return f"/api/planning/weeks/{self.plan.id}/shopping-list/"

    def test_empty_plan_is_rejected(self):
        self.assertEqual(self.client.post(self._url()).status_code, 400)

    def test_list_contains_all_ingredients(self):
        PlannedMeal.objects.create(
            weekly_plan=self.plan, recipe=self.recipe,
            date=self.plan.start_date, meal_type="dejeuner",
        )
        r = self.client.post(self._url())
        self.assertEqual(r.status_code, 201)
        self.assertEqual(len(r.data["items"]), 2)

    def test_quantities_are_summed(self):
        for meal_type in ("dejeuner", "diner"):
            PlannedMeal.objects.create(
                weekly_plan=self.plan, recipe=self.recipe,
                date=self.plan.start_date, meal_type=meal_type,
            )
        r = self.client.post(self._url())
        flour = next(i for i in r.data["items"] if i["ingredient"] == self.flour.id)
        self.assertEqual(Decimal(flour["quantity"]), Decimal("600"))

    def test_stock_is_subtracted(self):
        PlannedMeal.objects.create(
            weekly_plan=self.plan, recipe=self.recipe,
            date=self.plan.start_date, meal_type="dejeuner",
        )
        UserIngredientStock.objects.create(
            user=self.user, ingredient=self.flour, quantity=100, unit="g"
        )
        UserIngredientStock.objects.create(
            user=self.user, ingredient=self.milk, quantity=1000, unit="ml"
        )
        r = self.client.post(self._url())
        self.assertEqual(len(r.data["items"]), 1)
        self.assertEqual(Decimal(r.data["items"][0]["quantity"]), Decimal("200"))
        self.assertEqual(ShoppingList.objects.filter(user=self.user).count(), 1)

    def test_cannot_build_list_from_other_users_plan(self):
        other_plan = make_plan(make_user("other@example.com"))
        r = self.client.post(f"/api/planning/weeks/{other_plan.id}/shopping-list/")
        self.assertEqual(r.status_code, 404)


class RecipePermissionTests(APITestCase):
    def test_recipes_are_public(self):
        make_recipe()
        self.assertEqual(self.client.get("/api/recipes/").status_code, 200)

    def test_normal_user_cannot_create_recipe(self):
        self.client.force_authenticate(make_user())
        r = self.client.post("/api/recipes/", {
            "name": "X", "dish_type": "plat", "preparation_time": 10,
            "calories": 100, "instructions": "...",
        }, format="json")
        self.assertEqual(r.status_code, 403)

    def test_invalid_filter_returns_400(self):
        self.assertEqual(self.client.get("/api/recipes/?max_time=abc").status_code, 400)