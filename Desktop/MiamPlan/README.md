# MiamPlan

Application React + Vite de planification des menus et de gestion des recettes.

## Lancer le projet

Prérequis : Node.js compatible avec la version de Vite indiquée dans `package.json`.

```bash
npm install
npm run dev
```

Pour vérifier la compilation de production :

```bash
npm run build
npm run preview
```

## Catalogue de recettes

Le catalogue intégré contient exactement **1 000 recettes distinctes** :

- 501 recettes issues de **UniTools World Recipes** ;
- 499 recettes sélectionnées dans le fichier CSV Allrecipes fourni pour cette intégration ;
- parmi les 499 ajouts, 80 sont classées européennes (France, Italie, Espagne, Grèce, Allemagne, Royaume-Uni/Irlande, Europe centrale et du Nord) ;
- les 419 autres ajouts couvrent plusieurs cuisines internationales.

Les fiches intégrées contiennent des ingrédients, des étapes et les quatre données nutritionnelles disponibles (calories, protéines, glucides, lipides). Les valeurs sont celles des sources, affichées par portion ; elles ne constituent pas une mesure de laboratoire.

### Photos

406 fiches possèdent une URL de photo issue de la source UniTools. Le CSV Allrecipes fourni ne contient pas de colonne photo : les autres fiches affichent donc une illustration neutre « Photo non disponible » plutôt qu'une photo répétée ou incorrecte.

### Langue et provenance

Le catalogue source est principalement en anglais. Les noms, ingrédients et étapes sont conservés dans la langue de la source afin de ne pas inventer de traductions. Les liens d'origine sont conservés dans les fiches lorsque disponibles.

Voir `RECIPE_CATALOG_SOURCES.md` pour les détails d'attribution et de provenance.

## Stockage local

Le catalogue de base est livré dans `src/data/recipeCatalog.json` et n'est pas recopié dans `localStorage`. Seules les recettes ajoutées par l'utilisateur et les préférences/favoris sont enregistrés localement.

## Photos des recettes générées par IA

Le catalogue contient uniquement la liste de plats fournie (≈150 plats et desserts), sans photo au départ. Pour les générer :

```bash
OPENAI_API_KEY=ta_clé npm run generate:images -- --limit 5   # test sur 5 recettes
OPENAI_API_KEY=ta_clé npm run generate:images                # toutes les recettes sans photo
npm run generate:images -- --dry-run                         # affiche les prompts sans appeler l'API
```

Les images sont enregistrées dans `public/recipes/` et le champ `image` de `src/data/recipeCatalog.json` est mis à jour.


### Ajout au planning manuel depuis une recette

Le bouton « + Ajouter au planning » place la recette dans une sélection en attente sans imposer de jour. Dans le planning manuel, l’utilisateur choisit le jour puis le créneau (Déjeuner ou Dîner) avec « + Ajouter » ; les recettes en attente sont alors insérées dans ce créneau, dans la limite de trois recettes.
