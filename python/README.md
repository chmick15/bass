# Génération des PDF hebdomadaires

## Principe

Chaque semaine du dossier `cours/` produit un PDF A4 imprimable :
`pdf/semaine-01.pdf` … `pdf/semaine-26.pdf` (382 pages au total).

Le document contient :

- **Page de couverture** : titre, thème, objectifs cochables, morceau de la
  semaine, compétences, encadré d'enregistrement hebdomadaire ;
- **Bilan mensuel** (semaines 4, 8, 13, 17, 22, 26) : tests avec cases de
  résultat et zone de comparaison ;
- **Les 5 séances** (4 obligatoires + 1 facultative), chacune avec : objectif,
  compétence, explication pédagogique, position des mains, tableau
  d'échauffement, exercices détaillés (tablatures monospace sur fond sombre,
  diagrammes/repères, tempo de départ, paliers, répétitions, critère),
  erreurs fréquentes/solutions en tableau, critères de réussite cochables,
  application, tableau des 3 variantes, ressource externe ;
- **Fiche de suivi de la semaine** : une case par séance (réalisée / date /
  tempo / observations), encadré d'enregistrement, lignes de bilan personnel ;
- **Annexe** : diagramme du manche E-A-D-G (frettes 0-12, noms des notes) et
  rappels de lecture.

Chaque page porte un en-tête (semaine, mois) et un pied de page numéroté.

## Utilisation

```bash
cd formation-basse        # racine du dépôt
pip install -r python/requirements.txt

python3 python/generate_pdfs.py          # régénère les 26 PDF
python3 python/generate_pdfs.py 1 7      # régénère seulement les semaines 1 et 7
python3 python/check_pdfs.py             # vérifie les 26 PDF automatiquement
```

## Vérifications automatiques (check_pdfs.py)

Pour chaque semaine, le script contrôle que le PDF existe, s'ouvre, et contient :
le titre, les 5 séances avec leur intitulé, les objectifs, la fiche de suivi,
l'annexe manche, et le bilan mensuel quand la semaine en prévoit un.

## Choix technique

**ReportLab** (Platypus) : bibliothèque Python de référence pour la mise en
page documentaire, installable via pip, sans dépendance externe au runtime.
Polices intégrées Helvetica/Courier (aucune ressource distante). La source de
vérité reste les JSON de `cours/` : le script ne contient aucun contenu
pédagogique, seulement la mise en page.

## Limites connues

- Les polices intégrées de ReportLab ne couvrent pas les emojis : ils sont
  retirés du texte PDF (les tableaux de la fiche de suivi utilisent des cases
  `[  ]` imprimables à la place).
- Les commentaires longs contenus dans les chaînes de tablature sont rendus en
  légende sous le bloc monospace pour garantir l'absence de débordement
  (vérifié sur les 26 fichiers).

## Pipeline Songsterr (riffs réels)

Les riffs des morceaux du répertoire sont extraits des transcriptions
Songsterr réelles (piste basse identifiée : bassiste et instrument), via le
CDN public de Songsterr et les snapshots Wayback des pages. Trois scripts,
dans l'ordre :

```bash
python3 python/analyze_songsterr.py   # data/songsterr/raw/*.json -> analyse.json
python3 python/build_riffs.py         # analyse.json -> data/songsterr/riffs.json (tabs ASCII + événements)
python3 python/sync_morceaux.py       # injecte riff_tab / riff_bpm / riff_info dans cours/mois-*/semaine-*.json
node tests/check_riffs.js             # round-trip : chaque tab relue par le parseur du site redonne les temps exacts
```

Notes d'analyse :
- les positions en triolet (1/6, 1/3 de temps) et les syncopes en 32e sont
  quantifiées au double-croche le plus proche ; l'écart et le nombre de notes
  concernées sont indiqués dans l'atelier de chaque semaine ;
- les transcriptions écrites sur manche 5-6 cordes (superstition,
  higher-ground, hysteria, sna) sont replacées sur un manche 4 cordes ;
- Chan Chan n'a pas de snapshot Songsterr exploitable : sa tablature de cours
  provient des sources vérifiées antérieures (non régénérée par ce pipeline).

## Ateliers morceaux (cours orienté musique)

`sync_morceaux.py` écrit `morceau.ateliers[]` dans chaque semaine : un atelier
par morceau, construit sur l'analyse réelle du riff — rythme attaqué en
décompte français, tonalité probable du riff (note la plus jouée + meilleur
gamme), notes avec leur case, et deux tablatures dérivées :

- **rythme à nu** : le rythme exact du riff sur une corde à vide ;
- **notes isolées** : les hauteurs du riff en noires, au doigté du riff.

Chaque atelier donne un plan en 4 étapes (rythme à nu -> notes isolées ->
assemblage lent -> tempo réel avec boucle ou piste Songsterr) et le lien
direct vers la tablature Songsterr. Le site affiche l'atelier dans la page
semaine et un encadré avec le lien Songsterr dans chaque séance qui mentionne
le morceau ; les PDF portent les mêmes blocs.
