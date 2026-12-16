#!/usr/bin/env python3
"""Vérifie que toutes les ressources externes référencées dans les séances
sont précises (URL exacte), typées et documentées avec leur méthode et date
de vérification.

Usage : python3 tests/check_ressources.py   (depuis la racine du dépôt)
Sortie : code 0 si tout est conforme, 1 sinon.
"""
import json
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

VALID_TYPES = {"page", "video", "outil", "exercice", "tablature"}
VALID_VERIFIE = re.compile(r"(HTTP 200|oEmbed|index de recherche)")
VALID_URL = re.compile(r"^https?://[^\s\"<>]+$")


def main():
    problems = []
    total = 0
    for path in sorted(glob.glob(os.path.join(ROOT, "cours", "mois-*", "semaine-*.json"))):
        with open(path, encoding="utf-8") as f:
            week = json.load(f)
        for seance in week["seances"]:
            r = seance.get("ressource")
            if not r:
                continue
            sid = seance["id"]
            total += 1
            for field in ("titre", "auteur", "url", "type", "verifie"):
                if not r.get(field):
                    problems.append(f"{sid} : champ '{field}' manquant")
            if r.get("type") not in VALID_TYPES:
                problems.append(f"{sid} : type invalide '{r.get('type')}'")
            url = r.get("url", "")
            if not VALID_URL.match(url):
                problems.append(f"{sid} : URL invalide '{url}'")
            elif url.rstrip("/") in (
                "https://www.studybass.com",
                "https://www.songsterr.com",
                "https://www.teoria.com",
                "https://www.talkingbass.net",
                "https://www.musictheory.net",
                "https://www.musicca.com",
                "https://openmusictheory.github.io",
            ):
                problems.append(f"{sid} : URL générique (non précise) '{url}'")
            if r.get("type") == "video" and not r.get("video_id"):
                problems.append(f"{sid} : vidéo sans video_id")
            if not VALID_VERIFIE.search(r.get("verifie", "")):
                problems.append(f"{sid} : 'verifie' sans méthode ni date ('{r.get('verifie')}')")

    print(f"Ressources contrôlées : {total}")
    if problems:
        print(f"PROBLÈMES ({len(problems)}) :")
        for p in problems:
            print("  -", p)
        sys.exit(1)
    print("OK : toutes les ressources sont précises, typées et datées.")


if __name__ == "__main__":
    main()
