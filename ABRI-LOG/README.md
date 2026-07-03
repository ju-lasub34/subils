# ABRI-LOG

Module autonome de gestion des stocks de caissons et futs de dechets dans les abris CO n°1 et n°2.

## Structure

- `index.html` : page principale du module.
- `scripts/abri-log.js` : logique de l'application.
- `styles/abri-log.css` : styles de l'interface.
- `data/abri-log-data.js` : base initiale partageable.
- `assets/logo-leap.svg` : logo utilise dans l'en-tete.

## Donnees

La page charge d'abord `data/abri-log-data.js`, puis utilise le stockage local du navigateur pour les modifications courantes.

Pour partager une base a jour :

1. Cliquer sur `Exporter sauvegarde`.
2. Archiver ou transmettre le fichier JSON exporte.
3. Importer cette sauvegarde sur un autre poste si besoin.

Une ecriture directe dans le dossier `data` depuis le navigateur n'est pas autorisee pour des raisons de securite. Pour une ecriture automatique locale, il faudra ajouter ensuite une petite couche Tauri ou serveur local.
