# Ajouts TP5 – MiamPlan

Les ajouts sont intégrés au projet existant sans refonte des écrans ni remplacement des styles existants.

## Fonctionnalités ajoutées

- Partage public du menu : le bouton de partage du planning crée une URL `/menu/partage/:id`. La page publique est en lecture seule, sans connexion ni barre latérale. Le lien embarque une copie du menu afin de pouvoir être ouvert sur un autre appareil sans serveur.
- Page d'accueil : ajout d'une section permettant de coller un lien public MiamPlan pour consulter le menu partagé.
- Notifications toast : contexte commun avec styles succès, erreur, avertissement et information, fermeture manuelle et disparition automatique. Les actions du planning, du tableau de bord, des ingrédients, des courses et de l'administration l'utilisent.
- Historique : accès direct « Historique » dans la navigation membre, ouvrant le panneau d'historique existant du planning.
- Administration : navigation dédiée avec gestion des catégories, tags et allergènes, journal d'activité (création/modification/suppression), filtres et pagination.
- Accès et erreurs : pages 403/404/500, ErrorBoundary et contrôle de session à chaque navigation. Une session expire après 30 minutes et redirige vers la connexion avec le message « Votre session a expiré ».
- Notifications récentes de démonstration affichées dans la cloche lorsqu'aucune notification réelle n'est disponible.
- Impression : masquage de la barre latérale et de l'en-tête lors de l'impression du planning.

## Données et limites

Le projet d'origine fonctionne avec des données locales (`localStorage`). Pour conserver cette architecture sans introduire de serveur ni modifier le reste de l'application, le lien public contient les données du menu dans son paramètre `data`. Il est donc consultable sur un autre appareil, mais les changements ultérieurs du planning ne mettent pas à jour un lien déjà créé : il faut générer un nouveau lien après modification.

Les catégories, tags, allergènes et journaux d'activité sont enregistrés localement dans le navigateur. Pour un usage multi-utilisateur réellement centralisé, il faudra connecter ultérieurement une API/backend.

## Vérification

Les fichiers JSX modifiés ont passé une vérification syntaxique TypeScript. La compilation Vite complète n'a pas pu être exécutée dans l'environnement de préparation, car l'installation des dépendances npm a expiré.
