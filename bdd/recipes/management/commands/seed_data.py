from django.core.management.base import BaseCommand

from recipes.models import (
    Allergen, Diet, Ingredient, Recipe, RecipeIngredient,
)

DIETS = ["Végétarien", "Vegan", "Sans gluten", "Halal"]

ALLERGENS = ["Gluten", "Lactose", "Arachides", "Œufs", "Poisson", "Fruits à coque"]

INGREDIENTS = {
    "Semoule": "cereales",
    "Pâtes": "cereales",
    "Riz": "cereales",
    "Lentilles": "legumineuses",
    "Pois chiches": "legumineuses",
    "Tomate": "legumes",
    "Oignon": "legumes",
    "Carotte": "legumes",
    "Courgette": "legumes",
    "Pomme de terre": "legumes",
    "Poulet": "autre",
    "Huile d'olive": "epicerie",
    "Sel": "epicerie",
    "Sucre": "epicerie",
    "Lait": "produits_laitiers",
}

RECIPES = [
    {
        "name": "Soupe de lentilles",
        "dish_type": "entree",
        "preparation_time": 30,
        "calories": 220,
        "instructions": "Faire revenir l'oignon et la carotte dans l'huile. "
                        "Ajouter les lentilles et couvrir d'eau. "
                        "Cuire 25 minutes, saler et mixer si désiré.",
        "diets": ["Végétarien", "Vegan", "Sans gluten", "Halal"],
        "allergens": [],
        "ingredients": [("Lentilles", 200, "g"), ("Oignon", 1, "pièce"),
                        ("Carotte", 2, "pièce"), ("Huile d'olive", 2, "c. à soupe"),
                        ("Sel", 1, "pincée")],
    },
    {
        "name": "Couscous aux légumes",
        "dish_type": "plat",
        "preparation_time": 60,
        "calories": 480,
        "instructions": "Cuire les légumes en bouillon avec les pois chiches. "
                        "Préparer la semoule à la vapeur avec un filet d'huile. "
                        "Servir la semoule avec les légumes et le bouillon.",
        "diets": ["Végétarien", "Vegan", "Halal"],
        "allergens": ["Gluten"],
        "ingredients": [("Semoule", 300, "g"), ("Carotte", 3, "pièce"),
                        ("Courgette", 2, "pièce"), ("Pois chiches", 150, "g"),
                        ("Oignon", 1, "pièce"), ("Huile d'olive", 3, "c. à soupe")],
    },
    {
        "name": "Poulet rôti aux pommes de terre",
        "dish_type": "plat",
        "preparation_time": 75,
        "calories": 550,
        "instructions": "Disposer le poulet et les pommes de terre dans un plat. "
                        "Arroser d'huile, saler et enfourner 1 heure à 200 °C.",
        "diets": ["Sans gluten", "Halal"],
        "allergens": [],
        "ingredients": [("Poulet", 800, "g"), ("Pomme de terre", 600, "g"),
                        ("Oignon", 1, "pièce"), ("Huile d'olive", 2, "c. à soupe"),
                        ("Sel", 1, "pincée")],
    },
    {
        "name": "Pâtes à la tomate",
        "dish_type": "plat",
        "preparation_time": 20,
        "calories": 420,
        "instructions": "Cuire les pâtes. Faire revenir l'oignon, ajouter les tomates "
                        "et laisser mijoter 10 minutes. Mélanger avec les pâtes.",
        "diets": ["Végétarien", "Vegan"],
        "allergens": ["Gluten"],
        "ingredients": [("Pâtes", 250, "g"), ("Tomate", 4, "pièce"),
                        ("Oignon", 1, "pièce"), ("Huile d'olive", 2, "c. à soupe")],
    },
    {
        "name": "Riz au lait",
        "dish_type": "dessert",
        "preparation_time": 35,
        "calories": 300,
        "instructions": "Faire cuire le riz dans le lait à feu doux en remuant. "
                        "Ajouter le sucre en fin de cuisson. Servir tiède ou froid.",
        "diets": ["Végétarien", "Sans gluten"],
        "allergens": ["Lactose"],
        "ingredients": [("Riz", 150, "g"), ("Lait", 1000, "ml"), ("Sucre", 80, "g")],
    },
    {
        "name": "Salade de tomates",
        "dish_type": "entree",
        "preparation_time": 10,
        "calories": 90,
        "instructions": "Couper les tomates et l'oignon, assaisonner avec l'huile et le sel.",
        "diets": ["Végétarien", "Vegan", "Sans gluten", "Halal"],
        "allergens": [],
        "ingredients": [("Tomate", 4, "pièce"), ("Oignon", 1, "pièce"),
                        ("Huile d'olive", 2, "c. à soupe"), ("Sel", 1, "pincée")],
    },
]


class Command(BaseCommand):
    help = "Remplit la base avec des régimes, allergènes, ingrédients et recettes."

    def handle(self, *args, **options):
        diets = {n: Diet.objects.get_or_create(name=n)[0] for n in DIETS}
        allergens = {n: Allergen.objects.get_or_create(name=n)[0] for n in ALLERGENS}
        ingredients = {
            n: Ingredient.objects.get_or_create(name=n, defaults={"category": c})[0]
            for n, c in INGREDIENTS.items()
        }

        for data in RECIPES:
            recipe, created = Recipe.objects.get_or_create(
                name=data["name"],
                defaults={
                    "dish_type": data["dish_type"],
                    "preparation_time": data["preparation_time"],
                    "calories": data["calories"],
                    "instructions": data["instructions"],
                },
            )
            if created:
                recipe.diets.set([diets[n] for n in data["diets"]])
                recipe.allergens.set([allergens[n] for n in data["allergens"]])
                for name, qty, unit in data["ingredients"]:
                    RecipeIngredient.objects.create(
                        recipe=recipe, ingredient=ingredients[name],
                        quantity=qty, unit=unit,
                    )

        self.stdout.write(self.style.SUCCESS(
            f"OK : {Diet.objects.count()} régimes, {Allergen.objects.count()} allergènes, "
            f"{Ingredient.objects.count()} ingrédients, {Recipe.objects.count()} recettes."
        ))