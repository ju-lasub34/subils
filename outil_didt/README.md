# Outil DI/DT

Outil autonome de pilotage des demandes DI/DT.

## Structure

- `index.html` : page principale de l'outil.
- `scripts/didt.js` : logique de l'application.
- `styles/didt.css` : styles de l'interface.
- `assets/logo-leap.svg` : logo utilisé dans l'en-tête.
- `data/didt-data.js` : base initiale partagée.

## Données

La page charge d'abord `data/didt-data.js`, puis utilise le stockage local du navigateur pour les modifications courantes.

Pour partager une base à jour avec d'autres utilisateurs :

1. Cliquer sur `Exporter sauvegarde`.
2. Remplacer ou archiver le fichier exporté dans le dossier `data`.
3. Importer cette sauvegarde sur un autre poste si besoin.

Une écriture automatique directe dans le dossier `data` depuis un navigateur n'est pas autorisée pour des raisons de sécurité. Pour une écriture automatique dans `data`, il faudra ajouter ensuite une petite couche Tauri ou serveur local.
