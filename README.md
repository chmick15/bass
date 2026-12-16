# Formation Basse — 6 mois

Formation complète de basse électrique pour débutant : 26 semaines, 130 séances
(4 obligatoires + 1 facultative par semaine, 40 à 60 minutes), en français.
Contenu : technique (doigts, main gauche, slap progressif), rythme, oreille,
théorie appliquée, improvisation, composition, répertoire multi-styles.

## Installation et utilisation (Mac)

1. Télécharge le projet : bouton **`< > Code` → Download ZIP** (ou l'archive
   de la [release](https://github.com/chmick15/bass/releases)), décompresse-le.
2. **Double-clique sur `index.html`** : le site s'ouvre dans ton navigateur.
   Aucun serveur, aucune installation, aucune connexion Internet nécessaires.
3. Guide détaillé (utilisation quotidienne, sauvegarde de progression) :
   **[docs/guide-site-mac.md](docs/guide-site-mac.md)**.

## Les PDF imprimables

Le dossier `pdf/` contient les 26 supports hebdomadaires (13-16 pages chacun),
à imprimer et remplir pendant les séances. Pour les régénérer après
modification des contenus : **[docs/guide-pdf.md](docs/guide-pdf.md)**.

## Structure du projet

```
index.html                 Site de formation (ouvrir celui-ci)
assets/
  css/style.css            Styles
  js/data.js               Données pédagogiques intégrées (généré)
  js/app.js                Application (JavaScript vanilla)
cours/
  CONVENTIONS.md           Conventions des contenus
  mois-01 … mois-06/       26 semaines au format JSON (source de vérité)
data/
  programme.json           Vue d'ensemble du programme
  ressources.json          Index des ressources externes référencées
  progression-exemple.json Exemple de fichier de progression
docs/
  guide-site-mac.md        Guide d'ouverture et d'utilisation du site sur Mac
  guide-pdf.md             Guide de régénération des PDF
pdf/
  semaine-01 … -26.pdf     Les 26 supports hebdomadaires imprimables
python/
  build_data.py            Régénère les données du site depuis cours/
  generate_pdfs.py         Régénère les 26 PDF (ReportLab)
  check_pdfs.py            Vérification automatique des PDF
  requirements.txt         Dépendances Python
tests/
  check_contenu.py         Complétude : 26 semaines, 130 séances, schéma
  smoke-test.js            Site : pages, séances, liens, sauvegarde, import/export
  check_offline.py         Aucune dépendance réseau
  check_ressources.py      Ressources externes conformes au registre
  checklist.md             Checklist qualité cochée
  rapport-tests.md         Rapport de tests (vérifié / restant)
CHANGELOG.md               Historique des versions
```

## Tous les tests

```bash
# Contenu pédagogique
python3 tests/check_contenu.py

# Site (Node requis : nodejs.org)
node tests/smoke-test.js

# Hors-ligne et ressources
python3 tests/check_offline.py
python3 tests/check_ressources.py    # + chemin du registre Phase 1 en argument si disponible

# PDF
pip3 install -r python/requirements.txt
python3 python/generate_pdfs.py
python3 python/check_pdfs.py
```

Résultats détaillés : [tests/rapport-tests.md](tests/rapport-tests.md).

## Contenus et droits

Les exercices et tablatures sont des créations originales ou des arrangements
pédagogiques (`confiance_tab` dans chaque semaine). Aucune tablature protégée
n'est reproduite : les morceaux du répertoire sont travaillés sous forme
d'extraits simplifiés, à croiser avec les ressources légales référencées dans
chaque séance. Les ressources externes sont optionnelles et nécessitent une
connexion Internet.
