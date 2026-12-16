#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Injecte les ateliers morceaux (analyse Songsterr) dans les semaines.

Songsterr est la source de vérité : le cours ne contient AUCUNE tablature de
morceau. Chaque atelier fournit l'analyse issue des données réelles de la
piste basse Songsterr (BPM, décompte rythmique, tonalité probable, notes avec
leur case, techniques) et des exercices théoriques basés sur le morceau ; la
pratique du morceau se fait directement sur Songsterr (lien direct).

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


def titre_morceau(r):
    parts = r["titre"].split("—")
    return parts[-1].strip() if len(parts) > 1 else r["titre"]


def gamme_notes(tonalite):
    """Nom des notes de la tonalité (ex. « Fa# mineur » -> liste FR)."""
    m = re.match(r"([A-G]#?) (majeur|mineur)", tonalite)
    if not m:
        return []
    tonic = m.group(1)  # nom anglais (NOMS) : E, F#, ...
    degres = GAMME_DEGRES[m.group(2)]
    ti = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].index(tonic)
    return [FR[("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")[(ti + d) % 12]]
            for d in degres]


GAMME_DEGRES = {"majeur": [0, 2, 4, 5, 7, 9, 11], "mineur": [0, 2, 3, 5, 7, 8, 10]}


def exercices_theorie(r, tonalite):
    """Exercices théoriques dérivés de l'analyse du riff (sans tablature)."""
    gamme = gamme_notes(tonalite)
    notes = [FR[n["nom"]] for n in r["notes_uniques"]]
    cases = ", ".join(
        "%s (corde %s case %d)" % (FR[n["nom"]], STR_LIGNES[n["c"]], n["f"])
        for n in r["notes_uniques"])
    pos = ", ".join(r["positions_rythme"])
    exos = []
    exos.append(
        "Comptage du riff : énonce le décompte à voix haute (%s) en battant "
        "le rythme du riff sur tes genoux, métronome à 60 BPM, sans la basse. "
        "Le rythme doit devenir automatique avant de toucher le manche."
        % (" ; ".join(r["positions_rythme"]) or "temps réguliers"))
    exos.append(
        "Repérage des notes : retrouve les %d notes du riff sur le manche "
        "(%s). Pour chaque note, dis son nom et sa case ; joue-la, laisse "
        "sonner, compare avec la note suivante du riff sur Songsterr."
        % (len(r["notes_uniques"]), cases))
    if gamme:
        exos.append(
            "Gamme du morceau : joue la gamme de %s (%s) en position, une "
            "note par temps à 60 BPM. Puis repère dans cette gamme toutes "
            "les notes utilisées par le riff (%s) : le riff vit dans cette "
            "gamme, c'est pourquoi il « sonne juste » avec le morceau."
            % (tonalite, ", ".join(gamme), ", ".join(sorted(set(notes)))))
    exos.append(
        "Oreille sur la piste : sur Songsterr, isole la piste basse seule et "
        "joue le riff mentalement avant de le jouer ; puis joue seulement la "
        "tonique du riff en suivant le morceau, et entends où elle change.")
    return exos


def atelier_de(slug, r):
    tonalite = r["tonalite_probable"]
    notes_cases = [
        {"nom": FR[n["nom"]], "corde": STR_LIGNES[n["c"]], "case": n["f"]}
        for n in r["notes_uniques"]
    ]
    pos = ", ".join(r["positions_rythme"])
    bits = [
        "Le riff attaque sur : %s." % pos if pos else "Riff tenu (peu d'attaques).",
        "Sous-division dominante : %s." % r["sous_division"],
    ]
    if r["quantise_16es"]:
        bits.append("%d note(s) décalée(s) de moins d'un 32e de temps pour "
                    "l'analyse (triolets ou syncopes de l'original)."
                    % r["quantise_16es"])
    if r.get("notes_replacees"):
        bits.append("%d note(s) de la transcription (manche 5-6 cordes) "
                    "replacée(s) sur un manche 4 cordes." % r["notes_replacees"])
    techniques = []
    t = r.get("techniques") or {}
    if t.get("staccato"):
        techniques.append("notes courtes (staccato)")
    if t.get("ghost"):
        techniques.append("notes étouffées (ghost)")
    if t.get("slide"):
        techniques.append("glissandi")
    if t.get("hammer_pull"):
        techniques.append("ligatures (hammer-on / pull-off)")
    plan = [
        "Ouvre la tablature Songsterr (lien ci-dessous) et isole la piste "
        "basse : écoute le riff 2-3 fois en suivant la tête de lecture.",
        "Compte : énonce le décompte du riff (%s) en le réécoutant à "
        "tempo réduit (curseur de vitesse Songsterr à 50 %%)." %
        (" ; ".join(r["positions_rythme"]) or "temps réguliers"),
        "Apprends le riff sur Songsterr : boucle sur la section du riff "
        "(sélection de mesures), tempo 50 %, puis 75 %, puis 100 %. "
        "Songsterr montre le doigté et le rythme note par note.",
        "Théorie et oreille : fais les exercices ci-dessous (comptage, "
        "repérage des notes, gamme), puis rejoue avec le morceau entier et "
        "repère où le riff change.",
    ]
    return {
        "slug": slug,
        "titre": titre_morceau(r),
        "titre_complet": r["titre"],
        "bpm": r["bpm"],
        "source": r["piste_nom"].strip(" |"),
        "decompte": " ; ".join(r["positions_rythme"]),
        "sous_division": r["sous_division"],
        "tonalite_probable": tonalite,
        "notes_cases": notes_cases,
        "techniques": techniques,
        "analyse_rythme": " ".join(bits),
        "analyse_notes": (
            "Tonalité probable du riff : %s (une basse seule ne tranche pas "
            "toujours, confirme à l'oreille avec le morceau). Notes utilisées, "
            "dans l'ordre d'apparition : %s."
            % (tonalite, " — ".join(
                "%s (corde %s, case %d)" % (FR[n["nom"]], STR_LIGNES[n["c"]], n["f"])
                for n in r["notes_uniques"]))),
        "exercices": exercices_theorie(r, tonalite),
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
        for champ in ("riff_tab", "riff_bpm", "riff_source", "riff_url", "riff_info"):
            m.pop(champ, None)
        m["confiance_tab"] = "pratique-sur-songsterr"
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
