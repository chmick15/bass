#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Contrôle de complétude du contenu pédagogique.

Vérifie :
  - 26 fichiers semaine présents, numérotés 1 à 26 sans trou ;
  - 130 séances : 4 obligatoires (A1-A4) + 1 facultative (-F) par semaine ;
  - tous les champs obligatoires du schéma (semaine et séances) ;
  - chaque séance a au moins un exercice complet ;
  - 3 variantes (facile/normale/difficile) par séance ;
  - un bilan mensuel sur les semaines 4, 8, 13, 17, 22, 26.

Usage : python3 tests/check_contenu.py
"""
import json
import glob
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

REQ_SEMAINE = ["semaine", "mois", "titre", "theme", "objectifs_semaine",
               "competences_semaine", "morceau", "enregistrement_hebdo", "seances"]
REQ_SEANCE = ["id", "titre", "duree_min", "repartition", "objectif", "competence",
              "explication", "position_mains", "echauffement", "exercices",
              "paliers_seance", "erreurs_frequentes", "criteres_reussite",
              "application", "variantes"]
REQ_EX = ["nom", "description", "repetitions", "critere_reussite"]
BILAN_WEEKS = {4, 8, 13, 17, 22, 26}


def main():
    problems = []
    files = sorted(glob.glob(os.path.join(ROOT, "cours", "mois-*", "semaine-*.json")))
    if len(files) != 26:
        problems.append("26 fichiers attendus, %d trouvés" % len(files))

    nums, n_seances = [], 0
    for f in files:
        try:
            d = json.load(open(f, encoding="utf-8"))
        except Exception as e:
            problems.append("%s : JSON invalide (%s)" % (f, e))
            continue
        nums.append(d["semaine"])
        for k in REQ_SEMAINE:
            if k not in d:
                problems.append("%s : champ '%s' manquant" % (f, k))
        ses = d["seances"]
        n_seances += len(ses)
        if len(ses) != 5:
            problems.append("%s : %d séances (attendu 5)" % (f, len(ses)))
        obligatoires = [s for s in ses if not s["id"].endswith("-F")]
        facultatives = [s for s in ses if s["id"].endswith("-F")]
        if len(obligatoires) != 4:
            problems.append("%s : %d séances obligatoires (attendu 4)" % (f, len(obligatoires)))
        if len(facultatives) != 1:
            problems.append("%s : %d séances facultatives (attendu 1)" % (f, len(facultatives)))
        for s in ses:
            for k in REQ_SEANCE:
                if k not in s:
                    problems.append("%s/%s : champ '%s' manquant" % (f, s.get("id"), k))
            if not s.get("exercices"):
                problems.append("%s/%s : aucun exercice" % (f, s["id"]))
            for ex in s.get("exercices", []):
                for k in REQ_EX:
                    if k not in ex:
                        problems.append("%s/%s : exercice sans '%s'" % (f, s["id"], k))
            for k in ("facile", "normale", "difficile"):
                if k not in s.get("variantes", {}):
                    problems.append("%s/%s : variante '%s' manquante" % (f, s["id"], k))
        if bool(d.get("bilan")) != (d["semaine"] in BILAN_WEEKS):
            problems.append("%s : bilan mensuel attendu=%s, présent=%s"
                            % (f, d["semaine"] in BILAN_WEEKS, bool(d.get("bilan"))))

    ids = [s["id"] for f in files for s in json.load(open(f, encoding="utf-8"))["seances"]]
    if len(set(ids)) != len(ids):
        problems.append("IDs de séance en doublon")
    if sorted(nums) != list(range(1, 27)):
        problems.append("Numérotation des semaines incomplète : %s" % sorted(nums))

    print("Fichiers : %d | Séances : %d | Semaines 1-26 : %s"
          % (len(files), n_seances, sorted(nums) == list(range(1, 27))))
    if problems:
        print("PROBLEMES (%d) :" % len(problems))
        for p in problems:
            print("  - " + p)
        sys.exit(1)
    print("OK : 26 semaines, 130 séances (4+1), schéma complet, 6 bilans mensuels, aucun doublon.")


if __name__ == "__main__":
    main()
