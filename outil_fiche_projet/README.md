# Outil fiche projet

Outil autonome de génération d'une fiche projet Jouvence EC/EG au format Word.

## Structure

- `index_fiche_jouvence.html` : page principale de l'outil.
- `index.html` : redirection vers la page principale.
- `styles/fiche-jouvence.css` : styles de l'interface.
- `scripts/fiche-jouvence.js` : génération Word, export JSON, import JSON et assistant IA.
- `server/ai-proxy.cjs` : proxy local pour les appels IA depuis le navigateur.
- `lancer_outil.bat` : lance le proxy local puis ouvre l outil.
- `demarrer_proxy.bat` : lance uniquement le proxy local.

## Utilisation

Le plus simple est de double-cliquer sur `lancer_outil.bat` : il démarre le proxy IA et ouvre `index.html`. Sinon, ouvrir `index.html` dans un navigateur, renseigner ou ajuster les champs, puis générer la fiche Word.

La génération Word utilise la bibliothèque `docx` chargée depuis `cdn.jsdelivr.net`. Les champs peuvent être exportés en JSON pour sauvegarder une version de travail et la recharger ensuite.

## Assistant IA

L'outil contient un bouton `Assistant IA` qui ouvre une fenêtre de questions. Après génération, les champs de la fiche sont remplis automatiquement. Le fournisseur `Gemini` est sélectionné par défaut, avec `OpenAI` disponible en option.

Le navigateur bloque souvent les appels directs vers une API IA depuis un fichier HTML local. Pour éviter ce blocage, lancer le proxy local depuis ce dossier :

```powershell
node .\server\ai-proxy.cjs
```

Puis ouvrir `index.html`, cliquer sur `Assistant IA`, choisir `Gemini`, renseigner la clé API Gemini et garder l'endpoint par défaut :

```text
http://127.0.0.1:8787/gemini/interactions
```

La clé Gemini peut aussi être fournie au proxy sans la saisir dans l'interface :

```powershell
$env:GEMINI_API_KEY="AIza..."
node .\server\ai-proxy.cjs
```

Pour OpenAI, sélectionner `OpenAI` dans la fenêtre et utiliser l'endpoint :

```text
http://127.0.0.1:8787/v1/responses
```