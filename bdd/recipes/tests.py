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

class MealMomentsTests(APITestCase):
    def setUp(self):
        self.user = make_user()
        self.client.force_authenticate(self.user)
        self.recipe = make_recipe()
        self.plan = make_plan(self.user)

    def test_new_moments_are_accepted(self):
        for meal_type in ("petit_dejeuner", "collation"):
            r = self.client.post("/api/planning/meals/", {
                "weekly_plan": self.plan.id, "recipe": self.recipe.id,
                "date": self.plan.start_date.isoformat(), "meal_type": meal_type,
            })
            self.assertEqual(r.status_code, 201, r.data)

    def test_today_menu_is_in_chronological_order(self):
        today = timezone.localdate()
        for meal_type in ("diner", "petit_dejeuner", "collation", "dejeuner"):
            PlannedMeal.objects.create(
                weekly_plan=self.plan, recipe=self.recipe, date=today, meal_type=meal_type
            )
        r = self.client.get("/api/planning/today/")
        self.assertEqual(
            [m["meal_type"] for m in r.data["meals"]],
            ["petit_dejeuner", "dejeuner", "collation", "diner"],
        )


class SlotConflictTests(APITestCase):
    def setUp(self):
        self.user = make_user()
        self.client.force_authenticate(self.user)
        self.plan = make_plan(self.user)
        self.day = self.plan.start_date
        self.tarte = make_recipe("Tarte")
        self.soupe = make_recipe("Soupe")
        self.meal = PlannedMeal.objects.create(
            weekly_plan=self.plan, recipe=self.tarte, date=self.day, meal_type="dejeuner"
        )

    def test_conflict_message_names_existing_recipe(self):
        r = self.client.post("/api/planning/meals/", {
            "weekly_plan": self.plan.id, "recipe": self.soupe.id,
            "date": self.day.isoformat(), "meal_type": "dejeuner",
        })
        self.assertEqual(r.status_code, 400)
        self.assertIn("Tarte", str(r.data))

    def test_patch_same_slot_is_not_a_conflict(self):
        r = self.client.patch(
            f"/api/planning/meals/{self.meal.id}/",
            {"recipe": self.soupe.id, "meal_type": "dejeuner"}, format="json",
        )
        self.assertEqual(r.status_code, 200, r.data)

    def test_patch_into_occupied_slot_is_rejected(self):
        other = PlannedMeal.objects.create(
            weekly_plan=self.plan, recipe=self.soupe, date=self.day, meal_type="diner"
        )
        r = self.client.patch(
            f"/api/planning/meals/{other.id}/", {"meal_type": "dejeuner"}, format="json"
        )
        self.assertEqual(r.status_code, 400)


class BulkPlanningTests(APITestCase):
    URL = "/api/planning/meals/bulk/"

    def setUp(self):
        self.user = make_user()
        self.client.force_authenticate(self.user)
        self.recipe = make_recipe("Couscous")
        self.plan = make_plan(self.user)
        start = self.plan.start_date
        self.days = [start + timedelta(days=i) for i in range(3)]

    def _post(self, **extra):
        payload = {
            "weekly_plan": self.plan.id, "recipe": self.recipe.id,
            "meal_type": "dejeuner", "dates": [d.isoformat() for d in self.days],
        }
        payload.update(extra)
        return self.client.post(self.URL, payload, format="json")

    def _occupy(self, day):
        return PlannedMeal.objects.create(
            weekly_plan=self.plan, recipe=make_recipe("Tarte"), date=day, meal_type="dejeuner"
        )

    def test_bulk_creates_meals(self):
        r = self._post()
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(len(r.data["created"]), 3)
        self.assertEqual(PlannedMeal.objects.count(), 3)

    def test_bulk_conflict_returns_409_and_creates_nothing(self):
        self._occupy(self.days[1])
        r = self._post()
        self.assertEqual(r.status_code, 409)
        self.assertEqual(len(r.data["conflicts"]), 1)
        self.assertEqual(r.data["conflicts"][0]["recipe"], "Tarte")
        self.assertEqual(PlannedMeal.objects.count(), 1)

    def test_bulk_skip_keeps_existing_meal(self):
        existing = self._occupy(self.days[1])
        r = self._post(on_conflict="skip")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(len(r.data["created"]), 2)
        self.assertEqual(r.data["skipped"], [self.days[1].isoformat()])
        existing.refresh_from_db()
        self.assertEqual(existing.recipe.name, "Tarte")

    def test_bulk_replace_overwrites_existing_meal(self):
        existing = self._occupy(self.days[1])
        r = self._post(on_conflict="replace")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["replaced"], [self.days[1].isoformat()])
        self.assertEqual(len(r.data["created"]), 2)
        existing.refresh_from_db()
        self.assertEqual(existing.recipe, self.recipe)

    def test_bulk_rejects_dates_outside_week(self):
        outside = (self.plan.end_date + timedelta(days=1)).isoformat()
        r = self._post(dates=[outside])
        self.assertEqual(r.status_code, 400)
        self.assertEqual(PlannedMeal.objects.count(), 0)

    def test_bulk_rejects_other_users_plan(self):
        other_plan = make_plan(make_user("other@example.com"))
        r = self._post(
            weekly_plan=other_plan.id, dates=[other_plan.start_date.isoformat()]
        )
        self.assertEqual(r.status_code, 400)

    def test_bulk_requires_at_least_one_date(self):
        self.assertEqual(self._post(dates=[]).status_code, 400)


class PlannedRecipeIndicatorTests(APITestCase):
    def setUp(self):
        self.user = make_user()
        self.recipe = make_recipe("Soupe")
        self.today = timezone.localdate()

    def _recipe_entry(self):
        r = self.client.get("/api/recipes/")
        self.assertEqual(r.status_code, 200)
        results = r.data["results"] if isinstance(r.data, dict) else r.data
        return next(item for item in results if item["id"] == self.recipe.id)

    def test_recipe_list_shows_planned_dates(self):
        plan = make_plan(self.user)
        PlannedMeal.objects.create(
            weekly_plan=plan, recipe=self.recipe, date=self.today, meal_type="diner"
        )
        self.client.force_authenticate(self.user)
        self.assertEqual(self._recipe_entry()["planned_dates"], [self.today.isoformat()])

    def test_past_meals_are_not_counted(self):
        past_start = self.today - timedelta(days=14)
        plan = make_plan(self.user, start=past_start)
        PlannedMeal.objects.create(
            weekly_plan=plan, recipe=self.recipe, date=past_start, meal_type="diner"
        )
        self.client.force_authenticate(self.user)
        self.assertEqual(self._recipe_entry()["planned_dates"], [])

    def test_anonymous_gets_empty_list(self):
        self.assertEqual(self._recipe_entry()["planned_dates"], [])

    def test_other_users_meals_are_not_shown(self):
        other = make_user("other@example.com")
        plan = make_plan(other)
        PlannedMeal.objects.create(
            weekly_plan=plan, recipe=self.recipe, date=self.today, meal_type="diner"
        )
        self.client.force_authenticate(self.user)
        self.assertEqual(self._recipe_entry()["planned_dates"], [])


class ProtectedDeleteTests(APITestCase):
    def setUp(self):
        self.admin = make_user("boss@example.com", is_staff=True)
        self.client.force_authenticate(self.admin)

    def test_deleting_used_ingredient_returns_409(self):
        flour = Ingredient.objects.create(name="Farine")
        make_recipe("Crêpes", [(flour, 300, "g")])
        r = self.client.delete(f"/api/ingredients/{flour.id}/")
        self.assertEqual(r.status_code, 409)
        self.assertTrue(Ingredient.objects.filter(pk=flour.pk).exists())

    def test_deleting_unused_ingredient_works(self):
        salt = Ingredient.objects.create(name="Sel")
        r = self.client.delete(f"/api/ingredients/{salt.id}/")
        self.assertEqual(r.status_code, 204)
        self.assertFalse(Ingredient.objects.filter(pk=salt.pk).exists())

    def test_normal_user_still_cannot_delete(self):
        salt = Ingredient.objects.create(name="Sel")
        self.client.force_authenticate(make_user("simple@example.com"))
        r = self.client.delete(f"/api/ingredients/{salt.id}/")
        self.assertEqual(r.status_code, 403)


class PaginationTests(APITestCase):
    def setUp(self):
        for i in range(5):
            make_recipe(f"Recette {i}")

    def test_without_page_returns_plain_list(self):
        r = self.client.get("/api/recipes/")
        self.assertIsInstance(r.data, list)
        self.assertEqual(len(r.data), 5)

    def test_with_page_returns_paginated_object(self):
        r = self.client.get("/api/recipes/?page=1&page_size=2")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["count"], 5)
        self.assertEqual(len(r.data["results"]), 2)
        self.assertIsNotNone(r.data["next"])

    def test_page_size_is_capped(self):
        r = self.client.get("/api/recipes/?page=1&page_size=1000")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(r.data["results"]), 5)


from django.db import connection
from django.test.utils import CaptureQueriesContext

from .models import FavoriteRecipe, RecipeReview


class RecipeListPerformanceTests(APITestCase):
    def setUp(self):
        self.user = make_user()

    def _list(self):
        r = self.client.get("/api/recipes/")
        self.assertEqual(r.status_code, 200)
        return r.data["results"] if isinstance(r.data, dict) else r.data

    def test_average_rating_value(self):
        recipe = make_recipe("Soupe")
        RecipeReview.objects.create(user=self.user, recipe=recipe, rating=5)
        RecipeReview.objects.create(user=make_user("b@example.com"), recipe=recipe, rating=3)
        make_recipe("Sans avis")
        by_name = {item["name"]: item for item in self._list()}
        self.assertEqual(by_name["Soupe"]["average_rating"], 4.0)
        self.assertIsNone(by_name["Sans avis"]["average_rating"])

    def test_is_favorite_flag(self):
        fav = make_recipe("Favorite")
        make_recipe("Autre")
        FavoriteRecipe.objects.create(user=self.user, recipe=fav)
        self.client.force_authenticate(self.user)
        by_name = {item["name"]: item for item in self._list()}
        self.assertTrue(by_name["Favorite"]["is_favorite"])
        self.assertFalse(by_name["Autre"]["is_favorite"])

    def test_query_count_does_not_grow_with_recipes(self):
        self.client.force_authenticate(self.user)
        for i in range(3):
            make_recipe(f"Recette {i}")
        with CaptureQueriesContext(connection) as small:
            self._list()
        for i in range(3, 13):
            make_recipe(f"Recette {i}")
        with CaptureQueriesContext(connection) as large:
            self._list()
        self.assertEqual(len(large), len(small))
