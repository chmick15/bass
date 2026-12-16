# Checklist qualité — Phase 5

Chaque point indique la commande qui le vérifie. Ne pas cocher sans exécuter.

## Contenu pédagogique

- [x] 26 semaines présentes, numérotées 1 à 26 — `python3 tests/check_contenu.py`
- [x] 130 séances (4 obligatoires + 1 facultative par semaine) — `python3 tests/check_contenu.py`
- [x] Schéma JSON complet (tous les champs obligatoires) — `python3 tests/check_contenu.py`
- [x] 6 bilans mensuels (S4, S8, S13, S17, S22, S26) — `python3 tests/check_contenu.py`
- [x] Aucun placeholder ni contenu de démonstration — `grep -rniE '(lorem|placeholder|TODO|FIXME)' cours/` → 0 résultat

## Site HTML

- [x] Syntaxe JavaScript valide — `node --check assets/js/app.js && node --check assets/js/data.js`
- [x] 5 pages principales rendues — `node tests/smoke-test.js`
- [x] 26 semaines rendues — `node tests/smoke-test.js`
- [x] 130 séances rendues avec tous leurs blocs — `node tests/smoke-test.js`
- [x] 157 liens internes résolvent tous (aucune page « introuvable ») — `node tests/smoke-test.js`
- [x] Cases « séance réalisée » persistées avec date — `node tests/smoke-test.js`
- [x] État conservé après rechargement — `node tests/smoke-test.js`
- [x] Notes personnelles (séance + semaine) et tempos persistés — `node tests/smoke-test.js`
- [x] Export JSON produit une charge valide — `node tests/smoke-test.js`
- [x] Import JSON remplace la progression et se voit dans l'interface — `node tests/smoke-test.js`
- [x] Bouton « Réinitialiser » fonctionnel (bug détecté puis corrigé) — `node tests/smoke-test.js`
- [x] 165 tablatures rendues, chaque ligne de corde présente — `node tests/smoke-test.js`
- [x] Aucune dépendance réseau (scripts relatifs, pas de fetch/XHR/@import) — `python3 tests/check_offline.py`
- [x] Échappement HTML vérifié (aucun `<script>` injectable depuis les données) — `node tests/smoke-test.js`

## PDF

- [x] 26 PDF existent et s'ouvrent — `python3 python/check_pdfs.py`
- [x] Chaque PDF contient titre, 5 séances, objectifs, fiche de suivi, annexe — `python3 python/check_pdfs.py`
- [x] Bilans mensuels présents dans les 6 semaines concernées — `python3 python/check_pdfs.py`
- [x] 382 pages, aucun débordement de texte (rendu PyMuPDF) — voir `tests/rapport-tests.md`
- [x] Tablatures présentes dans les PDF (ex. S03 : 8 pages avec tablature)
- [x] Régénération reproductible — `python3 python/generate_pdfs.py`

## Ressources externes

- [x] 25 ressources uniques, toutes en https — `python3 tests/check_ressources.py <registre>`
- [x] Indexées dans `data/ressources.json` et affichées dans la page Ressources du site
- [x] Domaines conformes au registre Phase 1 (+ 1 domaine vérifié en direct le 2026-12-16)

## À tester par l'utilisateur (non exécutable dans cet environnement)

- [ ] Rendu visuel du site dans Safari/Chrome sur Mac (`file://`)
- [ ] Confort de lecture à l'écran (tailles, contrastes)
- [ ] Impression d'un PDF (marges imprimante réelle)
- [ ] Téléchargement de l'export JSON puis réimport sur un autre navigateur
