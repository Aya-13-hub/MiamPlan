from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from recipes.models import PlannedMeal, Recipe, WeeklyPlan

User = get_user_model()


class Command(BaseCommand):
    help = "Crée un planning de démonstration pour la semaine en cours."

    def add_arguments(self, parser):
        parser.add_argument("--email", help="E-mail de l'utilisateur (par défaut : le premier compte)")

    def handle(self, *args, **options):
        if options["email"]:
            user = User.objects.filter(email__iexact=options["email"]).first()
        else:
            user = User.objects.order_by("id").first()
        if not user:
            raise CommandError("Utilisateur introuvable.")

        recipes = list(Recipe.objects.order_by("id"))
        if not recipes:
            raise CommandError("Aucune recette : lancez d'abord seed_data.")

        today = timezone.localdate()
        monday = today - timedelta(days=today.weekday())
        plan, _ = WeeklyPlan.objects.get_or_create(
            user=user,
            start_date=monday,
            defaults={"end_date": monday + timedelta(days=6)},
        )

        i = 0
        for d in range(7):
            day = monday + timedelta(days=d)
            for meal_type in ("dejeuner", "diner"):
                PlannedMeal.objects.get_or_create(
                    weekly_plan=plan, date=day, meal_type=meal_type,
                    defaults={"recipe": recipes[i % len(recipes)]},
                )
                i += 1

        self.stdout.write(self.style.SUCCESS(
            f"OK : planning du {monday} pour {user.email} "
            f"({PlannedMeal.objects.filter(weekly_plan=plan).count()} repas)."
        ))
