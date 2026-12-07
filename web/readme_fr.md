# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## En ligne et téléchargement

Après un déploiement Pages réussi : [Ouvrir Studio](https://jamitzky.github.io/fjson/web/) · [HTML autonome](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [Page de téléchargement](https://jamitzky.github.io/fjson/).

Le [manifeste](DESIGN-MANIFEST.md) impose un seul fichier HTML hors ligne, sans capacités système pour les programmes FJ@. [GitHub Actions](../.github/workflows/studio-pages.yml) reconstruit l’IDE à partir des sources modulaires, teste l’interpréteur, les modules, les exemples et l’IDE, puis ouvre une copie isolée dans Chromium, réseau désactivé. Seuls les builds réussis de main sont publiés. L’artefact `fjson-studio-offline` contient le HTML, la licence et le ZIP des sources correspondantes. Choisir GitHub Actions comme Source dans [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages).

## FJSON et fjnice

**New** propose six types : `json-data`, `fjson`, `fjnice`, `fjson-shell`, `fjnice-shell`, `Doku`. Les écrans étroits affichent un onglet ; les écrans larges affichent un panneau côte à côte par tranche de 420 pixels CSS, dans la limite des onglets ouverts. Les résultats restent dans un panneau unique en dessous. Dès 1100 pixels CSS, les définitions globales apparaissent à côté des résultats. Les séparateurs horizontaux et verticaux (y compris résultats/définitions) sont réglables à la souris ou avec les flèches. La barre de menus sur une ligne commence par Run, puis New, Layout, Format, File, Help et Misc. Layout propose Auto et 1 à 12 fenêtres, selon la largeur et les onglets ouverts. Format propose fjson2fjnice, fjnice2fjson, format-fjson et format-fjnice, avec une largeur cible de 88 caractères. File propose Load, Save, Load data et Save data. Help regroupe Examples, Shell snippets, Tutorials, Doku et Handbook. Misc contient Settings (taille de police, largeur de formatage, réinitialisation des largeurs), Reset session et les thèmes Dark/Light. Load data cible l’onglet de données actif ou un nouvel onglet ; Save data utilise l’onglet actif ou le dernier utilisé. **Run** (Ctrl/⌘+Entrée) exécute l’onglet de code ou shell actif ; pour les données, il valide et lie le JSON sans l’évaluer. Les onglets initiaux sont fjson, json-data et fjson-shell. Tous partagent la même session. Le premier onglet de données est lié à `@data`, puis `@data2`, `@data3`, etc. Fermer un onglet retire sa liaison. Les données ouvertes sont reliées avant chaque exécution. Format met en forme l’onglet actif ; les boutons de conversion ouvrent un nouvel onglet de code ou shell. Ouvrir/enregistrer utilise le type actif ; `.fjn` et `.fjnice` contiennent du fjnice, les données restent JSON. Ctrl/⌘+S enregistre l’onglet actif. Réinitialiser efface la session et les résultats. Les fichiers sont gérés par le navigateur, sans permission système pour FJ@.

Les 73 leçons FJSON, 72 exemples fjnice, 43 étapes du tutoriel, 11 extraits shell, Doku et Handbuch restent disponibles hors ligne. Les extraits sont insérés dans un onglet shell sans exécution. Les exemples peuvent remplacer `@data` par les données Fred ou les références. Le registre partagé et le compilateur Python sont décrits dans le [guide fjnice](../studio/README.md). Le Core 0.3 reste inchangé.

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

[fjson-studio.html](fjson-studio.html) · [README](README.md) · [SHOWCASE](../SHOWCASE.md)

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

**Run | File | New | Format | Misc | Help** est l’ordre des menus ; Layout se trouve dans Misc. FJ@nice accepte les opérateurs `+ - * / ^`, les comparaisons, les dyades `.op.`, `let({bindings}, body)` et `letrec({bindings}, body)`. La bibliothèque propose `type` et `dispatch` binaire par types exacts et jokers. Les anciens alias arithmétiques restent valides. Voir le [guide](../studio/README.md).
