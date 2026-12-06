# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## En ligne et téléchargement

Après un déploiement Pages réussi : [Ouvrir Studio](https://jamitzky.github.io/fjson/web/) · [HTML autonome](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [Page de téléchargement](https://jamitzky.github.io/fjson/).

Le [manifeste](DESIGN-MANIFEST.md) impose un seul fichier HTML hors ligne, sans capacités système pour les programmes FJ@. [GitHub Actions](../.github/workflows/studio-pages.yml) reconstruit l’IDE à partir des sources modulaires, teste l’interpréteur, les modules, les exemples et l’IDE, puis ouvre une copie isolée dans Chromium, réseau désactivé. Seuls les builds réussis de main sont publiés. L’artefact `fjson-studio-offline` contient le HTML, la licence et le ZIP des sources correspondantes. Choisir GitHub Actions comme Source dans [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages).

## Fichier unique pour une utilisation hors ligne

[fjson-studio.html](fjson-studio.html) contient l’intégralité de l’interpréteur JavaScript, de l’IDE et du CSS. Télécharger ce seul fichier et l’ouvrir localement dans un navigateur. Aucun serveur ni accès Internet nécessaire.

Le code est à gauche, les données à droite, avec un séparateur déplaçable. Les onglets de code ne changent que l’éditeur gauche, ceux de données l’éditeur droit. L’exécution utilise le code visible et tous les onglets de données ouverts. Ouvrir et enregistrer concernent le dernier onglet sélectionné.

Les onglets initiaux sont Input et Daten (données). Les boutons ＋ Code et ＋ Daten créent d’autres onglets. Le premier onglet de données est accessible sous `@data`, les suivants sous `@data2`, `@data3`, etc. Les noms restent associés aux onglets ; fermer un onglet retire sa liaison. Coller les données ou charger un fichier JSON local. Tous les onglets de données ouverts sont reliés à chaque exécution.

Pour les données `{"answer": 41}`, exécuter :

```json
["@plus", ["@get", "@data", "answer"], 1]
```

Résultat : 42. `@get` lit une clé d’objet ou un indice de tableau ; `@length` compte les entrées. Des données JSON invalides arrêtent l’évaluation avec une erreur. La coloration syntaxique distingue identifiants, chaînes, nombres et ponctuation JSON.

Les fonctions `@matcho`, `@membero` et `@patho` interrogent les données imbriquées. Les exemples de [LOGIC_JSON.md](../LOGIC_JSON.md) fonctionnent avec les données chargées dans `@data`.

Le menu Beispiele contient 73 leçons en huit catégories dépliables : bases JSON, fonctions, contrôle de flux, arithmétique, intervalles et listes, logique, requêtes de graphes et composition J. Shell-Snippets insère onze expressions courtes sans les exécuter. Tutorial propose 43 étapes sur les bases, fonctions, données, requêtes relationnelles, graphes, modules et composition J. Chaque étape explique le sujet, permet de naviguer et de charger et exécuter son exemple. Les textes sont intégrés hors ligne.

Les exemples J chargent la [bibliothèque J](../J_MODULE.md) dans la session commune, y compris après sa réinitialisation. [SHOWCASE.md](../SHOWCASE.md) explique les opérations arithmétiques et sur les listes. Les exemples longs incluent une déclaration exécutable `@kommentar`. Les listes et objets simples tiennent sur une ligne ; les expressions imbriquées sont indentées.

Les exemples Fred et de références chargent automatiquement leurs données dans `@data`. [fred.json](../examples/fred.json) et [graph_refs.json](../examples/graph_refs.json) sont intégrés au HTML hors ligne. Enregistrer au préalable les modifications du tab de données si nécessaire.

Code ausführen ou Ctrl/⌘+Entrée exécute le code visible avec les données. Le shell en bas à gauche a son propre bouton et raccourci Ctrl/⌘+Entrée. Les résultats et erreurs apparaissent en bas à droite. Les séparateurs horizontal et vertical règlent la hauteur et la largeur du shell et du résultat ; ils se manipulent à la souris ou avec les flèches. La barre d’outils ouvre un JSON local dans l’onglet actif, enregistre cet onglet et réinitialise la session. Ctrl/⌘+S enregistre aussi l’onglet actif. Les déclarations globales persistent jusqu’à la réinitialisation. L’ouverture et l’enregistrement passent par le navigateur ; les programmes FJ@ ne reçoivent aucun accès au système de fichiers.

## Sources et développement

[index.html](index.html), [app.mjs](app.mjs), [showcase.mjs](showcase.mjs), [tutorial.mjs](tutorial.mjs) et [style.css](style.css) constituent la version modulaire et utilisent [../js/fjson.mjs](../js/fjson.mjs). Régénérer le fichier autonome après toute modification :

```sh
node web/build-standalone.mjs
node js/test-pages.mjs
```

Pour la version modulaire et la [page de test navigateur](../js/browser-test.html), lancer un serveur depuis la racine du dépôt :

```sh
python -m http.server 8000
```

Ouvrir http://localhost:8000/web/ ou http://localhost:8000/js/browser-test.html. Le fichier unique ne nécessite pas ce serveur. L’évaluation se fait localement ; l’IDE ne donne aux programmes FJ@ aucune capacité d’accès aux fichiers, processus ou réseau. L’interface et le tutoriel sont actuellement en allemand ; seule la documentation est traduite.
