#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Vérification automatique des 26 PDF hebdomadaires.

Contrôle pour chaque semaine :
  - le fichier existe et s'ouvre (lecture pypdf) ;
  - le titre de la semaine apparaît ;
  - les 5 séances (4 obligatoires + facultative) sont présentes avec leur intitulé ;
  - la fiche de suivi et l'annexe manche sont présentes ;
  - le bilan mensuel figure quand la semaine en prévoit un.

Usage : python3 python/check_pdfs.py
"""
import json
import glob
import os
import sys

from pypdf import PdfReader

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF_DIR = os.path.join(ROOT, "pdf")


def normalize(s):
    replacements = {"é": "e", "è": "e", "ê": "e", "à": "a", "â": "a", "î": "i",
                    "ï": "i", "ô": "o", "ö": "o", "û": "u", "ù": "u", "ç": "c",
                    "É": "E", "È": "E", "Ê": "E", "À": "A", "Ô": "O", "Û": "U",
                    "œ": "oe", "Œ": "OE", "'": "'", "'": "'", "\u2019": "'"}
    for k, v in replacements.items():
        s = s.replace(k, v)
    return s.lower()


def main():
    weeks = []
    for path in sorted(glob.glob(os.path.join(ROOT, "cours", "mois-*", "semaine-*.json"))):
        with open(path, encoding="utf-8") as f:
            weeks.append(json.load(f))
    weeks.sort(key=lambda w: w["semaine"])

    failures = []
    total_pages = 0
    for w in weeks:
        n = w["semaine"]
        path = os.path.join(PDF_DIR, "semaine-%02d.pdf" % n)
        if not os.path.exists(path):
            failures.append("S%02d : fichier manquant" % n)
            continue
        try:
            reader = PdfReader(path)
        except Exception as e:
            failures.append("S%02d : PDF illisible (%s)" % (n, e))
            continue
        text = normalize(" ".join((p.extract_text() or "") for p in reader.pages))
        total_pages += len(reader.pages)

        if normalize(w["titre"])[:25] not in text:
            failures.append("S%02d : titre absent" % n)
        for s in w["seances"]:
            if normalize(s["id"]) not in text:
                failures.append("S%02d : séance %s absente" % (n, s["id"]))
            elif normalize(s["titre"])[:20] not in text:
                failures.append("S%02d : intitulé de %s absent" % (n, s["id"]))
        if "fiche de suivi de la semaine" not in text:
            failures.append("S%02d : fiche de suivi absente" % n)
        if "le manche de reference" not in text:
            failures.append("S%02d : annexe manche absente" % n)
        if w.get("bilan") and normalize(w["bilan"].get("titre", ""))[:20] not in text:
            failures.append("S%02d : bilan mensuel absent" % n)
        if "objectifs de la semaine" not in text:
            failures.append("S%02d : objectifs absents" % n)

        status = "OK (%d pages)" % len(reader.pages)
        if any(f.startswith("S%02d" % n) for f in failures):
            status = "PROBLEME"
        print("S%02d : %s" % (n, status))

    print("\nTotal : %d PDF, %d pages" % (len(weeks), total_pages))
    if failures:
        print("PROBLEMES (%d) :" % len(failures))
        for f in failures:
            print("  - " + f)
        sys.exit(1)
    print("Tous les PDF existent, s'ouvrent et contiennent les 5 seances, la fiche de suivi et l'annexe.")


if __name__ == "__main__":
    main()
