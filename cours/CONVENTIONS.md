# PHASE 3 — Conventions de rédaction des semaines

## Emplacement et nommage
- Un fichier JSON par semaine : `formation-basse/cours/mois-XX/semaine-XX.json`
- Répartition : mois-01 = S1–S4, mois-02 = S5–S8, mois-03 = S9–S13, mois-04 = S14–S17, mois-05 = S18–S22, mois-06 = S23–S26.
- Identifiants de séance : `S01-A1` à `S01-A4` (obligatoires), `S01-F` (facultative).

## Schéma JSON d'une semaine
```json
{
  "semaine": 1,
  "mois": 1,
  "titre": "...",
  "theme": "...",
  "objectifs_semaine": ["..."],
  "competences_semaine": ["..."],
  "morceau": { "nom": "...", "categorie": "A|B|C", "type": "riff|extrait|approche|composition", "confiance_tab": "exact-simplifie|arrangement-pedagogique", "note": "..." },
  "bilan": null,
  "enregistrement_hebdo": "consigne d'enregistrement de la semaine",
  "seances": [ /* 4 objets */ ],
  "seance_facultative": { /* 1 objet, même forme */ }
}
```

Chaque séance (obligatoire ou facultative) contient les 17 éléments imposés :
```json
{
  "id": "S01-A1",
  "titre": "...",
  "duree_min": 50,
  "repartition": { "echauffement": "5 min", "...": "..." },
  "objectif": "...",
  "competence": "...",
  "explication": "texte pédagogique complet",
  "position_mains": "description précise main droite + main gauche",
  "echauffement": [ { "nom": "...", "contenu": "...", "duree": "3 min" } ],
  "exercices": [
    {
      "nom": "...",
      "description": "quoi jouer, comment, combien de répétitions",
      "tablature": "G|----...|\nD|----...|\nA|----...|\nE|----...|\n   1 & 2 & 3 & 4 &",
      "diagramme": null,
      "tempo_depart": 60,
      "paliers": [60, 65, 70],
      "repetitions": "...",
      "critere_reussite": "..."
    }
  ],
  "tempo_depart": 60,
  "paliers_seance": [60, 65, 70, 75],
  "erreurs_frequentes": [ { "erreur": "...", "solution": "..." } ],
  "criteres_reussite": [ "..." ],
  "application": "lien avec le morceau ou la création personnelle",
  "variantes": { "facile": "...", "normale": "...", "difficile": "..." },
  "ressource": { "titre": "...", "auteur": "...", "url": "..." }
}
```

## Conventions de tablature
- Ordre des lignes : G, D, A, E (aigu → grave). Basse 4 cordes E-A-D-G.
- Une ligne de compte sous la tablature : `1 & 2 & 3 & 4 &` (croches), `1 e & a 2 e & a ...` (doubles croches).
- `0` = corde à vide. `h` = hammer-on, `p` = pull-off, `/` = glissando montant, `x` = note étouffée (ghost), `-` = tenue du silence/de la note.
- Toute tablature est un exercice original ou un **arrangement pédagogique** ; le champ `confiance_tab` du morceau distingue :
  - `exact-simplifie` : riff principal simplifié fidèle au morceau (à recouper une fois avec la ressource vérifiée en Phase 5) ;
  - `arrangement-pedagogique` : exercice original construit sur l'harmonie/le rythme du morceau, non destiné à reproduire la ligne exacte.

## Règles de fond
- Chaque séance est un cours complet travaillable seul : explication, position des mains, échauffement, 2 à 4 exercices progressifs, tempo de départ et paliers, erreurs + solutions, critères mesurables, application, 3 variantes, ressource externe vérifiée si utile.
- Aucune douleur ni tension : règle rappelée dans les séances techniques et de slap.
- Le métronome est central : chaque exercice a un tempo de départ et des paliers de +5 BPM.
- Les ressources citées proviennent du registre Phase 1 (`phase1/registre-sources.md`) ; toute URL ajoutée ici doit y être retracée.
- Les données de progression (dates, tempos atteints, notes) ne sont pas dans ces fichiers : elles relèvent du site (Phase 4).
