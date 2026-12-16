#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Injecte les ateliers morceaux (issus de l'analyse Songsterr) dans les semaines.

Pour chaque semaine dont le morceau a une capture Songsterr vérifiée, construit
morceau.ateliers[] : un atelier par morceau, avec :
  - riff_tab / rythme_tab / notes_tab : tablatures ASCII (riff exact, rythme à
    nu sur corde à vide, notes isolées en noires)
  - bpm réel, piste source, lien Songsterr exact
  - analyse_rythme : attaques du riff en décompte français
  - analyse_notes : tonalité probable + notes du riff avec leur case
  - plan : 4 étapes de travail (rythme -> notes -> assemblage lent -> tempo réel)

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

FR = {"C": "Do", "C#": "Do#", "D": "Ré", "D#": "Ré#", "E": "Mi", "F": "Fa",
      "F#": "Fa#", "G": "Sol", "G#": "Sol#", "A": "La", "A#": "La#", "B": "Si"}
STR_LIGNES = ["G", "D", "A", "E"]  # index Songsterr (0 = aigu)
CORDES_FR = {"G": "corde G (aiguë)", "D": "corde D", "A": "corde A", "E": "corde E (grave)"}


def titre_morceau(r):
    """« Bob Marley — Is This Love » -> « Is This Love »."""
    parts = r["titre"].split("—")
    return parts[-1].strip() if len(parts) > 1 else r["titre"]


def atelier_de(slug, r):
    notes = " — ".join(
        "%s (%s%d)" % (FR[n["nom"]], STR_LIGNES[n["c"]], n["f"])
        for n in r["notes_uniques"])
    analyse_notes = (
        "Tonalité probable du riff : %s (une basse seule ne tranche pas "
        "toujours, confirme à l'oreille avec le morceau). Notes utilisées, "
        "dans l'ordre d'apparition : %s." % (r["tonalite_probable"], notes))
    pos = ", ".join(r["positions_rythme"])
    bits = [
        "Le riff attaque sur : %s." % pos if pos else "Riff tenu (peu d'attaques).",
        "Sous-division dominante : %s." % r["sous_division"],
    ]
    if r["quantise_16es"]:
        bits.append("%d note(s) décalée(s) de moins d'un 32e de temps pour la "
                    "lecture (triolets ou syncopes de l'original)."
                    % r["quantise_16es"])
    if r.get("notes_replacees"):
        bits.append("%d note(s) replacée(s) sur un manche 4 cordes."
                    % r["notes_replacees"])
    analyse_rythme = " ".join(bits)
    plan = [
        "Rythme à nu : joue la tablature « rythme seul » (une seule corde à "
        "vide) en suivant le décompte, à 60 BPM puis 80 BPM, sans manquer une "
        "attaque. La régularité passe avant tout.",
        "Notes isolées : joue la tablature « notes seules » en noires, en "
        "repérant chaque case sur le manche ; reviens en position entre deux "
        "notes éloignées.",
        "Assemblage lent : riff complet à 50 % puis 75 % du tempo réel "
        "(boutons ×0,5 et ×0,75 sous la tablature du riff).",
        "Tempo réel (%d BPM) : boucle 🔁 sur la tablature, ou lance la piste "
        "Songsterr (lien ci-dessous) et joue le riff par-dessus, puis "
        "accompagne tout le morceau." % r["bpm"],
    ]
    return {
        "slug": slug,
        "titre": titre_morceau(r),
        "titre_complet": r["titre"],
        "bpm": r["bpm"],
        "source": r["piste_nom"].strip(" |"),
        "riff_tab": r["tab"],
        "rythme_tab": r["rythme_tab"],
        "rythme_corde": r["rythme_corde"],
        "notes_tab": r["notes_tab"],
        "analyse_rythme": analyse_rythme,
        "analyse_notes": analyse_notes,
        "plan": plan,
        "repetitions": r["repetitions"],
        "nb_mesures_riff": r["nb_mesures_riff"],
    }


def main():
    riffs = json.load(open(RIFFS))
    modifiees = []
    for path in sorted(glob.glob(os.path.join(ROOT, "cours", "mois-*", "semaine-*.json"))):
        w = json.load(open(path))
        m = w.get("morceau") or {}
        slugs = [s for s, sems in SEMAINES.items() if w["semaine"] in sems and s in riffs]
        if not slugs:
            continue
        ateliers = []
        for slug in slugs:
            r = riffs[slug]
            a = atelier_de(slug, r)
            url_exacte = None
            for st in m.get("songsterr") or []:
                if re.search(r"s%d$" % (r.get("song_id") or 0), st.get("url", "")):
                    url_exacte = st["url"]
                    break
            a["url"] = url_exacte or r["source_url"]
            ateliers.append(a)
        m["ateliers"] = ateliers
        first = ateliers[0]
        m["riff_tab"] = first["riff_tab"]
        m["riff_bpm"] = first["bpm"]
        m["riff_source"] = first["source"]
        m["riff_url"] = first["url"]
        m["riff_info"] = first["analyse_rythme"] + " " + first["analyse_notes"]
        m["confiance_tab"] = "riff-exact-songsterr"
        with open(path, "w", encoding="utf-8") as f:
            json.dump(w, f, ensure_ascii=False, indent=2)
            f.write("\n")
        modifiees.append((w["semaine"], m["nom"],
                          "; ".join("%s : %d BPM" % (a["titre"], a["bpm"]) for a in ateliers)))
    for sem, nom, infos in modifiees:
        print("S%02d  %-55s %s" % (sem, nom, infos))
    print(len(modifiees), "semaines mises à jour")


if __name__ == "__main__":
    main()
