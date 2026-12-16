# CHANGELOG

## v1.0.0 — 2026-12-16

Première version complète de la formation.

### Phase 1 — Recherche documentaire
- Registre des sources vérifiées (StudyBass, TalkingBass, BassBuzz, Musicca,
  teoria, Songsterr, backing tracks…). Décision : leçons autonomes hors ligne,
  ressources externes optionnelles.

### Phase 2 — Conception pédagogique
- Programme de 26 semaines : 6 mois, cadres hebdomadaires, progression du slap
  (introduit S8, max 1 séance/semaine), classement des morceaux en catégories
  A/B/C, semaines de consolidation et bilans mensuels.

### Phase 3 — Rédaction intégrale (`cours/`)
- 26 fichiers JSON, 130 séances détaillées (4 obligatoires + 1 facultative),
  avec les 17 éléments imposés par séance (objectif, explication, position des
  mains, échauffement, exercices avec tablatures originales, tempos et
  paliers, erreurs/solutions, critères, application, 3 variantes, ressources).
- Conventions documentées dans `cours/CONVENTIONS.md`.

### Phase 4A — Site de formation (`index.html`, `assets/`)
- Site hors ligne HTML/CSS/JS vanilla : navigation mois/semaine/séance,
  leçons complètes, tablatures colorées, diagramme du manche, suivi des
  séances, tempos, notes personnelles, bilans mensuels, tableau de bord,
  export/import JSON, sauvegarde localStorage.
- Données générées par `python/build_data.py` depuis `cours/`.

### Phase 4B — PDF hebdomadaires (`python/`, `pdf/`)
- `python/generate_pdfs.py` (ReportLab) : 26 PDF A4 imprimables (382 pages)
  avec couverture, bilans, séances complètes, fiches de suivi, annexe manche.
- `python/check_pdfs.py` : vérification automatique du contenu.

### Phase 5 — Contrôle qualité et assemblage
- Suite de tests automatisés : `tests/check_contenu.py`, `tests/smoke-test.js`,
  `tests/check_offline.py`, `tests/check_ressources.py`, `python/check_pdfs.py`.
- 1 bug corrigé : bouton « Réinitialiser » du tableau de bord non branché.
- 2 débordements de texte PDF corrigés (légendes de tablature).
- Domaine `openmusictheory.github.io` vérifié en direct (HTTP 200, 2026-12-16).
- Documentation : README, `docs/guide-site-mac.md`, `docs/guide-pdf.md`,
  `tests/checklist.md`, `tests/rapport-tests.md`.
- Archive ZIP de distribution publiée en release GitHub.
