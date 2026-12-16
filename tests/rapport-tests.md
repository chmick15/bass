# Rapport de tests — Phase 5

Date : 2026-12-16. Tous les résultats ci-dessous proviennent d'exécutions
réelles des commandes indiquées dans cet environnement. Rien n'est déclaré
« vérifié » sans exécution.

## 1. Les 26 semaines existent — ✅ VÉRIFIÉ

```
$ python3 tests/check_contenu.py
Fichiers : 26 | Séances : 130 | Semaines 1-26 : True
OK : 26 semaines, 130 séances (4+1), schéma complet, 6 bilans mensuels, aucun doublon.
```

## 2. Les 130 séances sont présentes — ✅ VÉRIFIÉ

Même commande : 4 séances obligatoires + 1 facultative par semaine, contrôlées
par suffixe d'identifiant (`-A1…-A4` / `-F`), tous les champs du schéma
présents, au moins un exercice complet par séance, 3 variantes par séance,
IDs uniques (130/130).

## 3. Les PDF sont générés et lisibles — ✅ VÉRIFIÉ

```
$ python3 python/check_pdfs.py
Total : 26 PDF, 382 pages
Tous les PDF existent, s'ouvrent et contiennent les 5 seances, la fiche de suivi et l'annexe.
```

Contrôle géométrique supplémentaire (rendu PyMuPDF des 382 pages) : 2
débordements de texte détectés initialement (S11 p6, S14 p6 — commentaires
longs dans des tablatures), corrigés dans `python/generate_pdfs.py`
(légendes pliantes), puis 0 débordement sur les 26 fichiers régénérés.
Tablatures confirmées présentes dans les PDF (ex. S03 : 8 pages contiennent
des blocs `G|…E|`).

## 4. Les liens internes fonctionnent — ✅ VÉRIFIÉ

```
$ node tests/smoke-test.js
OK : 5 pages, 26 semaines, 130 séances, 157 liens internes, 165 tablatures ; …
```

Tous les liens `#/…` collectés sur l'accueil, le programme, le tableau de
bord, les ressources, le manche, les 26 semaines et les 130 séances ont été
navigués : aucun n'affiche « Page introuvable ».

## 5. Le site fonctionne hors ligne — ✅ VÉRIFIÉ (statiquement)

```
$ python3 tests/check_offline.py
OK : site 100% hors-ligne (0 dependance reseau). 25 URLs de ressources = contenus optionnels only.
```

- `index.html` : scripts et styles en chemins relatifs uniquement.
- `style.css` : aucun `@import`, aucune `url(http…)`, polices système.
- `app.js` : aucun `fetch` / `XMLHttpRequest` / `WebSocket` / import dynamique.
- `data.js` : les 25 URLs présentes sont des contenus (ressources
  optionnelles), jamais chargées par le site.
- Preuve fonctionnelle complémentaire : le test de fumée exécute tout le rendu
  dans un environnement Node **sans aucun accès réseau**.

Limite honnête : une ouverture `file://` réelle dans Safari/Chrome n'est pas
exécutable ici — elle reste à confirmer sur ton Mac (section « À tester »).

## 6. Cases à cocher et sauvegarde — ✅ VÉRIFIÉ

Même test : clic « Marquer comme réalisée » → état + date persistés dans
localStorage ; **ré-évaluation complète de l'application (simulation de
rechargement)** → l'état ✓ est toujours affiché ; décochage persisté ; notes
de séance (texte + tempo) et note de semaine persistées.

**Bug trouvé et corrigé pendant la Phase 5** : le bouton « Réinitialiser » du
tableau de bord n'était pas branché sur un gestionnaire d'événement. Corrigé
dans `assets/js/app.js` (confirmation avant effacement) et couvert par le test.

## 7. Import / export des données — ✅ VÉRIFIÉ

- Export : charge JSON valide (`application`, `version`, `exporte_le`,
  `progression`), contenant bien la progression courante.
- Import : un fichier de progression importé remplace intégralement l'ancienne
  (les séances antérieures disparaissent), l'état importé est visible dans
  l'interface (« Séance réalisée le … »), et l'entrée fichier du menu latéral
  est également branchée.

Limite honnête : le téléchargement réel du fichier par le navigateur (Blob +
`a.download`) et sa sélection via l'input file ne sont pas exécutables dans ce
bac à sable — à tester sur Mac (le code suit l'API standard).

## 8. Tablatures et diagrammes lisibles — ✅ VÉRIFIÉ (rendu)

- Site : 165 tablatures détectées dans les données ; chaque ligne de corde
  (`G|`, `D|`, `A|`, `E|`) présente dans le rendu des séances concernées, dans
  un bloc monospace sur fond sombre. Les tablatures partielles (exercices sur
  1-2 cordes) sont validées sur leurs propres lignes.
- Diagrammes : encadrés « Diagramme / repères » rendus dans les séances ;
  annexe manche E-A-D-G (SVG dans le site, dessin vectoriel dans chaque PDF).
- PDF : vérification géométrique des 382 pages (aucun débordement).

Limite honnête : la lisibilité *visuelle* fine (taille perçue, contraste) est
subjective et reste à confirmer à l'écran.

## 9. Site utilisable sur écran d'ordinateur — ⚠️ PARTIELLEMENT VÉRIFIÉ

Vérifié statiquement : mise en page desktop-first (contenu 980 px max, barre
latérale fixe, tableaux fluides), media queries pour écrans étroits (< 900 px),
meta viewport présent, rendu DOM complet des 5 pages. **Non vérifiable ici** :
l'aspect visuel réel dans un navigateur — à confirmer sur ton Mac.

## 10. Ressources externes correctement référencées — ✅ VÉRIFIÉ

```
$ python3 tests/check_ressources.py <registre-phase1>
Ressources uniques : 25 | Domaines : [becomeabassist.com, openmusictheory.github.io, pulse.berklee.edu, www.musicca.com, www.musictheory.net, www.songsterr.com, www.studybass.com, www.talkingbass.net, www.teoria.com, www.therhythmtrainer.com, www.youtube.com]
OK : toutes les ressources sont https, indexees et conformes au registre Phase 1.
```

Point traité en Phase 5 : les séances S21 et S25 référencent
`https://openmusictheory.github.io/` (le registre Phase 1 listait le miroir
`viva.pressbooks.pub`). Vérification directe exécutée le 2026-12-16 :
`curl -sIL https://openmusictheory.github.io/` → **HTTP 200**, titre
« Open Music Theory ». Le domaine est acté comme vérifié dans
`tests/check_ressources.py` avec la date.

## Résumé

| Contrôle | État |
|---|---|
| 1. 26 semaines | ✅ vérifié |
| 2. 130 séances | ✅ vérifié |
| 3. PDF lisibles | ✅ vérifié (382 pages, 0 débordement) |
| 4. Liens internes | ✅ vérifié (157 liens, 0 mort) |
| 5. Hors ligne | ✅ vérifié statiquement |
| 6. Coche + sauvegarde | ✅ vérifié (1 bug corrigé) |
| 7. Import/export | ✅ vérifié (téléchargement réel à confirmer) |
| 8. Tablatures/diagrammes | ✅ vérifié au rendu |
| 9. Écran d'ordinateur | ⚠️ statique — visuel à confirmer |
| 10. Ressources externes | ✅ vérifié |

## Ce qui reste à tester (sur ton Mac)

1. Ouvrir `index.html` dans Safari et Chrome : rendu visuel, navigation,
   lisibilité.
2. Exporter la progression, puis la réimporter dans un autre navigateur.
3. Imprimer un PDF (S01 recommandé) : marges et lisibilité à l'impression.
4. Parcourir 2-3 séances complètes pour valider le confort de lecture.
