#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Injecte les riffs réels (Songsterr) dans les fiches morceau des semaines.

Pour chaque semaine dont le morceau a une capture Songsterr vérifiée, ajoute
dans morceau :
  - riff_tab      : tablature ASCII exacte du riff principal (conventions dépôt)
  - riff_bpm      : tempo réel du morceau
  - riff_source   : bassiste + instrument identifiés sur la piste Songsterr
  - riff_url      : lien direct vers la tablature Songsterr
  - riff_info     : analyse (répétitions, sous-division, notes, simplifications)

Usage : python3 python/sync_morceaux.py
"""
import json
import glob
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RIFFS = os.path.join(ROOT, "data", "songsterr", "riffs.json")

# slug Songsterr -> semaines concernées
SEMAINES = {
    "sna": [3, 4],
    "billie-jean": [5, 6],
    "abtd": [8],
    "under-pressure": [9],
    "otherside": [10],
    "get-lucky": [11],
    "is-this-love": [12, 13],
    "californication": [14],
    "every-breath-you-take": [15],
    "superstition": [16],
    "higher-ground": [17],
    "cant-stop": [18],
    "starlight": [19],
    "dont-stop-me-now": [19],
    "lose-yourself-to-dance": [20],
    "lovely-day": [21],
    "around-the-world": [22],
    "good-times": [23],
    "hysteria": [24],
    "virtual-insanity": [25],
}


def analyse_texte(r):
    bits = [
        "Riff principal mesuré sur la piste basse Songsterr « %s », "
        "répété %d fois dans le morceau, tempo réel %d BPM" % (
            r["piste_nom"].strip(" |"), r["repetitions"], r["bpm"]),
    ]
    if r["quantise_16es"]:
        bits.append(
            "%d note(s) décalée(s) de moins d'un 32e de temps pour la lecture "
            "(triolets ou syncopes de l'original)" % r["quantise_16es"])
    if r.get("notes_replacees"):
        bits.append("%d note(s) de la transcription Songsterr (manche 5-6 cordes) "
                    "replacée(s) sur un manche 4 cordes" % r["notes_replacees"])
    notes = r["riff_notes"]
    if notes:
        bits.append("notes du riff : " + notes)
    return " ; ".join(bits) + "."


def main():
    riffs = json.load(open(RIFFS))
    modifiees = []
    for path in sorted(glob.glob(os.path.join(ROOT, "cours", "mois-*", "semaine-*.json"))):
        w = json.load(open(path))
        m = w.get("morceau") or {}
        slugs = [s for s, sems in SEMAINES.items() if w["semaine"] in sems and s in riffs]
        if not slugs:
            continue
        lignes = []
        for slug in slugs:
            r = riffs[slug]
            m["riff_tab"] = r["tab"]
            m["riff_bpm"] = r["bpm"]
            m["riff_source"] = r["piste_nom"].strip(" |")
            url_exacte = None
            for st in m.get("songsterr") or []:
                if re.search(r"s%d$" % (r.get("song_id") or 0), st.get("url", "")):
                    url_exacte = st["url"]
                    break
            m["riff_url"] = url_exacte or r["source_url"]
            m["riff_info"] = analyse_texte(r)
            m["confiance_tab"] = "riff-exact-songsterr"
            lignes.append("%s : %d BPM" % (r["titre"], r["bpm"]))
        with open(path, "w", encoding="utf-8") as f:
            json.dump(w, f, ensure_ascii=False, indent=2)
            f.write("\n")
        modifiees.append((w["semaine"], m["nom"], "; ".join(lignes)))
    for sem, nom, infos in modifiees:
        print("S%02d  %-55s %s" % (sem, nom, infos))
    print(len(modifiees), "semaines mises à jour")


if __name__ == "__main__":
    main()
