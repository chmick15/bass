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
