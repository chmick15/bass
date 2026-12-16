# Formation Basse — 6 mois

Formation complète de basse électrique pour débutant : 26 semaines, 130 séances
(4 obligatoires + 1 facultative par semaine, 40 à 60 minutes), en français.

## Utiliser le site

1. Télécharge ce dépôt (bouton **Code → Download ZIP**) et décompresse-le.
2. Ouvre `index.html` dans ton navigateur (double-clic). Aucun serveur, aucune
   connexion Internet ni installation ne sont nécessaires : le site fonctionne
   hors ligne.
3. Fonctionnalités : navigation par mois/semaine/séance, leçons complètes,
   tablatures, diagrammes du manche, suivi des séances réalisées, tempos
   atteints, notes personnelles, bilans mensuels, tableau de bord, export et
   import de la progression en JSON, recherche instantanée dans la barre du
   haut (+ page de recherche avec filtres), métronome dépliable dans chaque
   exercice (boutons ▶ sur les paliers de BPM), lecture audio hors ligne des
   tablatures (bouton ▶ Écouter) avec la note jouée surlignée en temps réel et
   une barre de progression, motif Strudel généré depuis chaque tablature
   (rythme exact en tenues et contretemps, à coller dans strudel.cc pour
   s'accompagner en ligne), enregistreur audio par exercice et
   par séance (stocké dans le navigateur, téléchargeable en fichier),
   accordeur chromatique au micro + sons de référence E-A-D-G, et manche
   interactif où chaque note se joue au clic.

La progression est enregistrée dans le navigateur (localStorage) et les
enregistrements audio dans IndexedDB. Exporte ta progression régulièrement
(bouton ⬇ Exporter) pour la garder en sécurité. Tout fonctionne hors ligne
(métronome, écoute des tablatures, accordeur, enregistreur, recherche,
contenu pédagogique) ; seules les vidéos, les ressources externes et Strudel
nécessitent une connexion, et jamais obligatoirement.

## Structure

```
index.html            Site de formation (ouvrir celui-ci)
assets/
  css/style.css       Styles
  js/data.js          Données pédagogiques intégrées (généré, ne pas éditer)
  js/app.js           Application (JavaScript vanilla)
cours/
  CONVENTIONS.md      Conventions des contenus
  mois-01 … mois-06/  26 semaines au format JSON (source de vérité)
data/
  programme.json      Vue d'ensemble du programme
  ressources.json     Index des ressources externes référencées
  progression-exemple.json  Exemple de fichier de progression
python/
  build_data.py       Régénère assets/js/data.js, data/programme.json et
                      data/ressources.json depuis cours/
tests/
  smoke-test.js       Test de fumée du site (node tests/smoke-test.js)
  check_ressources.py Contrôle des ressources externes (python3 tests/check_ressources.py)
docs/
  registre-ressources.md  Registre des ressources vérifiées (méthode et date)
```

## Régénérer les données du site

Après toute modification des JSON de `cours/` :

```bash
python3 python/build_data.py
```

## Vérifier le site

```bash
node tests/smoke-test.js
```

## Contenus et droits

Les exercices et tablatures sont des créations originales ou des arrangements
pédagogiques (`confiance_tab` dans chaque semaine). Aucune tablature protégée
n'est reproduite : les morceaux du répertoire sont travaillés sous forme
d'extraits simplifiés, à croiser avec les ressources légales référencées dans
chaque séance. Les ressources externes sont optionnelles et nécessitent une
connexion Internet.
