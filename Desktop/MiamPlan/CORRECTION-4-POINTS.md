# Corrections – retours sur l'espace administrateur et les recettes

## Inclus dans cette version

1. **Utilisateurs (interface de démonstration)** : création avec nom/e-mail/mot de passe temporaire/rôle, modification du nom et de l'e-mail, suppression avec confirmation, changement de rôle et suspension/réactivation. Les actions sont enregistrées dans le journal existant.
2. **Google** : le faux bouton qui validait une connexion sans authentifier l'identité a été neutralisé. Il affiche maintenant un message explicite au lieu de connecter arbitrairement l'utilisateur. Une véritable connexion Google exige un serveur (Django), OAuth/OIDC, un identifiant client et la vérification du jeton côté serveur ; ces éléments ne sont pas présents dans cette archive.
3. **Ingrédients et nutrition** : le formulaire d'ajout de recette propose une liste de recherche alimentée par la base Open Food Calories déjà référencée dans le projet. La nutrition est calculée par portion à partir des quantités et affichée en aperçu (kcal, protéines, glucides, lipides). Pour une quantité en pièce/unité, saisir aussi le poids d'une pièce en grammes. Les mesures non convertibles ou ingrédients non reconnus ne sont pas inventés et sont exclus du calcul.
4. **Statistiques** : les vues Catégories et Tags affichent le nombre de recettes correspondantes, recalculé à partir du catalogue courant.

## Limites à connaître

- Cette archive est un frontend React/Vite avec stockage local (`localStorage`), pas une application reliée à un backend Django opérationnel. La gestion des utilisateurs ajoutée ici est donc locale au navigateur et ne constitue pas une gestion sécurisée de comptes en production.
- Les mots de passe ne doivent jamais être stockés en clair dans `localStorage` en production. Il faut les gérer côté serveur avec hachage sécurisé et sessions/cookies appropriés.
- Pour activer Google réellement, il faut configurer OAuth sur le backend et ne jamais déduire le rôle administrateur depuis les informations fournies par le navigateur.
- La base nutritionnelle est chargée depuis la repository Open Food Calories déjà présente dans `src/data/openFoodCalories.js`. Les calculs dépendent de la disponibilité de cette ressource réseau et de la correspondance exacte des noms.
- Aucun compte ni e-mail fictif n'a été présenté comme un compte réel. Les comptes de démonstration restent ceux documentés dans `src/store.js` et `src/auth.js`.

## Lancement

```bash
npm install
npm run dev
```
