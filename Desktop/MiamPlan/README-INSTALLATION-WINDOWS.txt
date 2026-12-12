MIAMPLAN - INSTALLATION WINDOWS

IMPORTANT : ouvrez dans VS Code le dossier MiamPlan-1000-recettes (celui qui contient directement package.json, index.html et src/).
Ne lancez pas Vite depuis le dossier parent du ZIP.

1. Installez Node.js version 20.19+ ou 22.12+.
2. Ouvrez le terminal VS Code dans le dossier qui contient package.json.
3. Exécutez :
   npm install
   npm run dev
4. Ouvrez l'adresse locale affichée par Vite (généralement http://localhost:5173/).

Si l'installation précédente était déjà faite et que l'application reste blanche :
   Ctrl+C
   rmdir /s /q node_modules
   del package-lock.json
   npm install
   npm run dev

Le dossier node_modules n'est volontairement pas inclus dans cette archive : npm install doit créer les dépendances adaptées à Windows.
