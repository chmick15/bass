#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Analyse des pistes basse Songsterr (JSON bruts du CDN).

Convertit data/songsterr/raw/*.json en data/songsterr/analyse.json :
  - BPM réel (automations.tempo), signature, réglage
  - événements de la piste basse (temps en croches, durée, corde/case)
  - riff principal détecté par recherche du motif le plus répété
  - techniques (staccato, ghost notes, démanché)
  - registre, densité rythmique, valeurs utilisées

Usage : python3 analyze_songsterr.py
"""
import json
import os
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "songsterr", "raw")
OUT = os.path.join(ROOT, "data", "songsterr", "analyse.json")

CORDES = ["G", "D", "A", "E"]
NOMS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def midi_vers_nom(m):
    return NOMS[m % 12] + str(m // 12 - 1)


def case_vers_midi(string_idx, fret, tuning):
    return tuning[string_idx] + fret


def evenements_piste(piste):
    """Liste d'événements triés : t (croches depuis le début), duree (croches),
    corde, case, midi, staccato, grace."""
    tuning = piste.get("tuning") or [43, 38, 33, 28]
    evs = []
    t = 0.0
    mesures = piste.get("measures") or []
    for m in mesures:
        sig = m.get("signature") or [4, 4]
        longueur_mesure = 4 * sig[0] / sig[1]  # en croches
        for v in m.get("voices") or []:
            tv = t
            for b in v.get("beats") or []:
                dur = b.get("duration") or [1, 4]
                d = 4 * dur[0] / dur[1]
                for n in b.get("notes") or []:
                    if n.get("isRest") or n.get("fret") is None or n.get("string") is None:
                        continue
                    evs.append({
                        "t": round(tv, 4),
                        "d": round(d, 4),
                        "c": n.get("string"),
                        "f": n.get("fret"),
                        "m": case_vers_midi(n["string"], n["fret"], tuning),
                        "s": bool(n.get("staccato")),
                        "g": bool(n.get("graceNote")),
                        "ghost": bool(n.get("isGhost")),
                        "let": bool(n.get("letRing")),
                        "vi": bool(n.get("vibrato")),
                        "slide": bool(n.get("slide")),
                        "ho": bool(n.get("hammerOn")),
                        "po": bool(n.get("pullOff")),
                        "vel": n.get("velocity"),
                    })
                tv += d
        t += longueur_mesure
    evs.sort(key=lambda e: e["t"])
    return evs, len(mesures)


def motif_clef(evs, debut, nb, tol=1e-3):
    """Empreinte d'un motif de nb croches : (offset relatif arrondi, corde, case)."""
    base = None
    cle = []
    for e in evs:
        if e["t"] < debut - tol or e["t"] >= debut + nb - tol:
            continue
        if base is None:
            base = e["t"]
        cle.append((round(e["t"] - base, 2), e["c"], e["f"]))
    return tuple(cle)


def riff_principal(evs, bpm, nb_mesures):
    """Détecte le motif d'1 mesure le plus répété (transposé ignoré : exact)."""
    if not evs:
        return None
    croches_mesure = 4.0
    # regroupe les événements par mesure supposée
    debut_max = max(e["t"] for e in evs)
    if debut_max < croches_mesure:
        return None
    compteur = Counter()
    details = {}
    for k in range(int(debut_max / croches_mesure) + 1):
        cle = motif_clef(evs, k * croches_mesure, croches_mesure)
        if len(cle) >= 3:
            compteur[cle] += 1
            details.setdefault(cle, k)
    if not compteur:
        return None
    cle, rep = compteur.most_common(1)[0]
    if rep < 2:
        return None
    mesure_ref = details[cle]
    notes = [
        {"t": round(o, 2), "c": c, "f": f}
        for (o, c, f) in cle
    ]
    return {
        "mesure_reference": mesure_ref,
        "repetitions": rep,
        "notes": notes,
    }


def analyse_piste(slug, piste_id, nom, piste, meta):
    evs, nb_mesures = evenements_piste(piste)
    if not evs:
        return None
    bpm = None
    tempos = piste.get("automations") or {}
    tempos = tempos.get("tempo") or []
    if tempos:
        bpm = tempos[0].get("bpm")
    tuning = piste.get("tuning") or [43, 38, 33, 28]
    midis = [e["m"] for e in evs]
    durees = Counter(e["d"] for e in evs)
    techniques = {
        "staccato": sum(1 for e in evs if e["s"]),
        "ghost": sum(1 for e in evs if e["ghost"]),
        "grace": sum(1 for e in evs if e["g"]),
        "slide": sum(1 for e in evs if e["slide"]),
        "hammer_pull": sum(1 for e in evs if e["ho"] or e["po"]),
        "vibrato": sum(1 for e in evs if e["vi"]),
        "let_ring": sum(1 for e in evs if e["let"]),
    }
    riff = riff_principal(evs, bpm, nb_mesures)
    return {
        "slug": slug,
        "piste": piste_id,
        "nom": nom,
        "titre": meta.get("titre", slug),
        "bpm": bpm,
        "signature": piste.get("signature") or [4, 4],
        "reglages": [
            (CORDES[i] if i < 4 else "corde%d" % (i + 1)) + "=" + midi_vers_nom(v)
            for i, v in enumerate(tuning)
        ],
        "nb_mesures": nb_mesures,
        "nb_notes": len(evs),
        "registre": {"grave": midi_vers_nom(min(midis)), "aigu": midi_vers_nom(max(midis))},
        "valeurs_rythmiques": {str(k): v for k, v in durees.most_common(6)},
        "techniques": {k: v for k, v in techniques.items() if v},
        "riff_principal": riff,
        "evenements": evs,
    }


def main():
    resultats = []
    fichiers = sorted(
        f for f in os.listdir(RAW)
        if f.endswith(".json") and not f.startswith("_") and ".meta." not in f
    )
    for f in fichiers:
        slug = f.split(".")[0]
        chemin = os.path.join(RAW, f)
        try:
            data = json.load(open(chemin))
        except Exception as exc:
            print("IGNORÉ", f, exc)
            continue
        if "tracks" in data:
            continue  # meta
        if slug.endswith(".meta"):
            continue
        try:
            meta = json.load(open(os.path.join(RAW, slug + ".meta.json")))
        except Exception:
            meta = {"titre": slug}
        res = analyse_piste(slug, data.get("partId", 0), data.get("name", "?"), data, meta)
        if res:
            resultats.append(res)
            print("OK", res["slug"], "p%d" % res["piste"], "BPM", res["bpm"],
                  "mesures", res["nb_mesures"], "notes", res["nb_notes"],
                  "riff x%d" % (res["riff_principal"]["repetitions"] if res["riff_principal"] else 0))
        else:
            print("VIDE", slug)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump({"genere_par": "analyze_songsterr.py", "source": "CDN Songsterr (Wayback)",
               "pistes": resultats}, open(OUT, "w"), ensure_ascii=False)
    print("Écrit :", OUT, len(resultats), "pistes")


if __name__ == "__main__":
    main()
