# Guide — régénérer les PDF

Les 26 PDF du dossier `pdf/` sont déjà générés. Tu n'as à régénérer que si tu
modifies les contenus pédagogiques (`cours/*.json`).

## Prérequis

- Python 3.9+ (préinstallé sur Mac : vérifie avec `python3 --version`)
- Une connexion Internet **une seule fois**, pour installer les bibliothèques

```bash
pip3 install -r requirements.txt
```

## Régénérer

Depuis la racine du dossier du projet :

```bash
# Les 26 PDF
python3 python/generate_pdfs.py

# Uniquement certaines semaines (ex. 1, 7 et 26)
python3 python/generate_pdfs.py 1 7 26

# Vérifier les 26 PDF automatiquement
python3 python/check_pdfs.py
```

Les fichiers sont écrits dans `pdf/semaine-XX.pdf` (les anciens sont remplacés).

## Si tu modifies les contenus du site aussi

Les JSON de `cours/` sont la source de vérité de tout le projet. Après une
modification :

```bash
python3 python/build_data.py     # met à jour les données du site
python3 python/generate_pdfs.py  # régénère les PDF
node tests/smoke-test.js         # vérifie le site (Node requis)
python3 python/check_pdfs.py     # vérifie les PDF
```

## En cas de problème

- `ModuleNotFoundError: reportlab` → relance `pip3 install -r requirements.txt`
- `Attendu 26 semaines` → un JSON manque ou est invalide dans `cours/` ;
  lance `python3 tests/check_contenu.py` pour identifier lequel.
- Sur Mac récents, si `pip3` installe pour un autre Python que `python3`,
  utilise `python3 -m pip install -r requirements.txt`.
