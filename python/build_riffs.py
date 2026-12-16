#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Extrait le riff principal réel de chaque morceau depuis l'analyse Songsterr.

Entrée : data/songsterr/analyse.json (produit par analyze_songsterr.py)
Sortie : data/songsterr/riffs.json
  pour chaque morceau : titre, BPM réel, piste basse choisie, riff principal
  (événements temps/corde/case + tablature ASCII générée dans les conventions
  du dépôt : 1 slot = 2 colonnes, décompte « 1 & 2 & 3 & 4 & » ou
  « 1 e & a 2 e & a... », barres de 16 ou 32 colonnes).

Usage : python3 python/build_riffs.py
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANALYSE = os.path.join(ROOT, "data", "songsterr", "analyse.json")
OUT = os.path.join(ROOT, "data", "songsterr", "riffs.json")

# Piste basse choisie par morceau (vérifiée dans les noms de pistes Songsterr :
# le bassiste réel est identifié). Chan Chan n'a pas de capture : hors de ce lot.
PISTE_CHOISIE = {
    "sna": 6,                      # piste basse 4 cordes (les pistes 3-4 sont sur manche 5+ cordes)
    "abtd": 2,                     # John Deacon
    "otherside": 4,                # Flea
    "is-this-love": 3,
    "superstition": 1,             # Stevie Wonder - Moog Bass
    "higher-ground": 0,            # Stevie Wonder | Moog Bass
    "cant-stop": 5,                # Flea | Fender Jazz
    "starlight": 3,                # Chris Wolstenholme (Bass)
    "dont-stop-me-now": 3,         # John Deacon
    "lose-yourself-to-dance": 2,
    "lovely-day": 1,               # John Rousseau
    "around-the-world": 0,
    "good-times": 3,               # Bernard Edwards
    "hysteria": 3,                 # Chris Wolstenholme | Pedulla (piste propre)
    "virtual-insanity": 3,         # Stuart Zender
    "billie-jean": 6,              # Louis Johnson | Music Man StingRay
    "get-lucky": 4,                # Nathan East | Yamaha BB 424X (4 cordes)
    "californication": 5,          # Flea | Modulus Flea
    "every-breath-you-take": 3,    # Sting | Fretless P-Bass
    "under-pressure": 4,           # John Deacon
}

STR_LIGNES = ["G", "D", "A", "E"]  # index Songsterr (0 = aigu)
NOMS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def vers_4_cordes(evs):
    """Replace les notes hors manche 4 cordes (tabs 5-6 cordes Songsterr).

    La note est ramenée dans E1..G3 puis placée sur la corde la plus grave
    offrant une case raisonnable (<= 12). Compteur : vers_4_cordes.nb.
    """
    vers_4_cordes.nb = 0
    bases = [43, 38, 33, 28]  # G, D, A, E
    out = []
    for e in evs:
        if 0 <= e["c"] <= 3 and 0 <= e["f"] <= 20:
            out.append(e)
            continue
        vers_4_cordes.nb += 1
        m = e["m"]
        while m > 55:
            m -= 12
        while m < 28:
            m += 12
        place = None
        for c, base in enumerate(bases):
            fret = m - base
            if 0 <= fret <= 12:
                place = (c, fret)
                break
        if place is None:
            place = (0, m - 43)
        out.append(dict(e, c=place[0], f=place[1], m=m))
    return out


def quantifie_16es(evs):
    """Quantifie les temps au double-croche le plus proche (triolets et
    syncopes en 32es inclus, écart max 1/8 de temps)."""
    out, deplaces, ecart_max = [], 0, 0.0
    for e in evs:
        tq = round(e["t"] * 4) / 4.0
        ecart = abs(tq - e["t"])
        if ecart > 1e-3:
            deplaces += 1
            ecart_max = max(ecart_max, ecart)
        if ecart > 0.13:
            return None, deplaces, ecart_max
        out.append(dict(e, t=tq))
    out.sort(key=lambda x: x["t"])
    return out, deplaces, ecart_max


def midi_nom(m):
    return NOMS[m % 12]


def slot_de(t, sub):
    """Numéro de slot (sub slots par temps) pour un temps en beats."""
    return int(round(t * sub))


def riff_de(evs, nb_mesures):
    """Renvoie (evenements_riff, nb_mesures_riff, repetitions).

    Essaie le motif de 1 mesure ; si moins de 4 répétitions, essaie 2 mesures.
    """
    best = None
    for nb in (1, 2):
        longueur = 4.0 * nb
        compteur = {}
        ref = {}
        for e in evs:
            if e["t"] >= longueur * (nb_mesures // nb if nb > 1 else nb_mesures):
                continue
        debut_max = max(e["t"] for e in evs)
        k = 0
        while k * longueur + longueur <= debut_max + 0.01:
            base = None
            cle = []
            for e in evs:
                if e["t"] < k * longueur - 1e-3 or e["t"] >= (k + 1) * longueur - 1e-3:
                    continue
                if base is None:
                    base = e["t"]
                cle.append((round(e["t"] - base, 3), e["c"], e["f"]))
            if len(cle) >= 3:
                cle = tuple(cle)
                compteur[cle] = compteur.get(cle, 0) + 1
                ref.setdefault(cle, k)
            k += 1
        if not compteur:
            continue
        cle, rep = max(compteur.items(), key=lambda kv: kv[1])
        if best is None or rep > best[2]:
            best = (cle, nb, rep, ref[cle])
        if nb == 1 and rep >= 4:
            break
    if not best:
        return None
    cle, nb, rep, k = best
    longueur = 4.0 * nb
    base = min(e["t"] for e in evs if k * longueur - 1e-3 <= e["t"] < (k + 1) * longueur)
    riff = []
    for e in evs:
        if k * longueur - 1e-3 <= e["t"] < (k + 1) * longueur:
            riff.append(dict(e, t=round(e["t"] - base, 3)))
    riff.sort(key=lambda e: e["t"])
    return riff, nb, rep


def tab_ascii(riff, nb_mesures_riff, sub):
    """Tablature ASCII dans les conventions du dépôt.

    sub = 2 (croches) ou 4 (doubles croches). 1 slot = 2 colonnes,
    décompte à partir de la colonne 3, 2 colonnes par slot.
    """
    slots_bar = 4 * sub
    # Cases à 2 chiffres : 3 colonnes par slot pour éviter les chevauchements
    largeur = 3 if any(e["f"] >= 10 for e in riff) else 2
    largeur_barre = largeur * slots_bar
    lignes = {s: [] for s in STR_LIGNES}
    for b in range(nb_mesures_riff):
        for s in STR_LIGNES:
            lignes[s].append(" " * largeur_barre + ("|" if b < nb_mesures_riff - 1 else ""))
    grille = {}
    for e in riff:
        b = int(e["t"] // 4)
        slot = slot_de(e["t"] - b * 4, sub)
        if slot >= slots_bar:
            slot = slots_bar - 1
        grille.setdefault((b, slot), []).append(e)
    for (b, slot), es in sorted(grille.items()):
        col = largeur * slot
        for e in es:
            s = STR_LIGNES[e["c"]]
            fret = str(e["f"])
            row = lignes[s][b]
            if col + len(fret) > len(row):
                continue
            lignes[s][b] = row[:col] + fret + row[col + len(fret):]
    corps = [s + "|" + "".join(lignes[s]) for s in STR_LIGNES]
    if sub == 2:
        toks = ["1", "&", "2", "&", "3", "&", "4", "&"]
    else:
        toks = ["1", "e", "&", "a", "2", "e", "&", "a",
                "3", "e", "&", "a", "4", "e", "&", "a"]
    sep = " " * (largeur - 1)
    count = "   "
    for b in range(nb_mesures_riff):
        count += sep.join(toks) + "  "
    count = count.rstrip()
    return "\n".join(corps) + "\n" + count


MAJ = ["C", "D", "E", "F", "G", "A", "B"]
GAMMES = {
    "majeur": [0, 2, 4, 5, 7, 9, 11],
    "mineur": [0, 2, 3, 5, 7, 8, 10],
}


def tonalite_probable(evs):
    """Tonalité la plus compatible avec les hauteurs jouées.

    La note la plus jouée par la basse est presque toujours la tonique ;
    si elle correspond au relatif mineur du meilleur mode majeur, on nomme
    la tonalité en mineur. À confirmer à l'oreille : une basse seule ne
    tranche pas toujours.
    """
    histo = [0] * 12
    for e in evs:
        histo[e["m"] % 12] += 1
    tonic_max = max(range(12), key=lambda p: (histo[p], p == 0))
    scores = {}
    for tonic in range(12):
        for mode, degres in GAMMES.items():
            scores[(tonic, mode)] = sum(histo[(tonic + d) % 12] for d in degres)
    # égalité départagée par la tonique la plus jouée
    (tonic, mode), score = max(
        scores.items(), key=lambda kv: (kv[1], kv[0][0] == tonic_max))
    if mode == "majeur" and tonic_max == (tonic + 9) % 12:
        return "%s mineur (relatif de %s majeur)" % (NOMS[tonic_max], NOMS[tonic])
    return "%s %s" % (NOMS[tonic], mode)


def label_position(t):
    """Position dans la mesure en vocabulaire de décompte français."""
    temps = int(t)
    frac = t - temps
    suffixe = {0.0: "", 0.25: " e", 0.5: " &", 0.75: " a"}.get(round(frac, 2))
    if suffixe is None:
        return None
    return str(temps + 1) + suffixe


def positions_rythme(riff):
    """Liste triée des attaques du riff, en décompte français."""
    labels = []
    for t in sorted({e["t"] for e in riff}):
        lb = label_position(t)
        if lb:
            labels.append(lb)
    return labels


def tab_rythme(riff, nb_mesures, sub):
    """Le même rythme, joué sur la corde la plus utilisée du riff, à vide."""
    from collections import Counter
    cordes = Counter(e["c"] for e in riff)
    corde = cordes.most_common(1)[0][0]
    nom_corde = STR_LIGNES[corde]
    riff_simple = [dict(e, f=0) for e in riff]
    tab = tab_ascii(riff_simple, nb_mesures, sub)
    return tab, nom_corde


def tab_notes(riff):
    """Les hauteurs du riff, une par temps (noires), au doigté du riff."""
    vues = set()
    uniques = []
    for e in riff:
        cle = (e["c"], e["f"])
        if cle not in vues:
            vues.add(cle)
            uniques.append(e)
    par_mesure = 4
    nb = max(1, -(-len(uniques) // par_mesure))
    faux = []
    for i, e in enumerate(uniques):
        faux.append(dict(e, t=float(i % par_mesure) + (i // par_mesure) * 4,
                         d=1.0, s=False))
    return tab_ascii(faux, nb, 2), uniques


def main():
    data = json.load(open(ANALYSE))
    index = {p["slug"]: p for p in json.load(
        open(os.path.join(ROOT, "data", "songsterr", "raw", "_index.json")))}
    resultats = {}
    for p in data["pistes"]:
        slug = p["slug"]
        if slug not in PISTE_CHOISIE or p["piste"] != PISTE_CHOISIE[slug]:
            continue
        evs = p["evenements"]
        evs = vers_4_cordes(evs)
        evs, deplaces, ecart = quantifie_16es(evs)
        if evs is None:
            print("IGNORÉ (positions non quantifiables) :", slug)
            continue
        # durées recalculées après quantification
        for i, e in enumerate(evs):
            nxt = evs[i + 1]["t"] if i + 1 < len(evs) else e["t"] + e["d"]
            e["d"] = round(min(max(nxt - e["t"], 0.25), 4), 4)
        sub = 2
        if any(abs((e["t"] * 2) % 1) > 1e-3 for e in evs):
            sub = 4
        r = riff_de(evs, p["nb_mesures"])
        if not r:
            print("SANS RIFF :", slug)
            continue
        riff, nb_r, rep = r
        infos = index.get(slug, {})
        meta_raw = None
        try:
            meta_raw = json.load(open(os.path.join(
                ROOT, "data", "songsterr", "raw", slug + ".meta.json")))
        except Exception:
            pass
        source_slug = (meta_raw or {}).get("source_slug") or infos.get("source_slug")
        song_id = (meta_raw or {}).get("songId") or infos.get("songId")
        url = "https://www.songsterr.com/a/wsa/%s-s%d" % (
            source_slug, song_id) if source_slug else (
            "https://www.songsterr.com/a/wsa/%s-bass-tab-s%d" % (slug, song_id or 0))
        notes_nom = " ".join(midi_nom(e["m"]) for e in riff)
        tab_ry, corde_ry = tab_rythme(riff, nb_r, sub)
        tab_no, notes_uniques = tab_notes(riff)
        pos = positions_rythme(riff)
        resultats[slug] = {
            "titre": p["titre"],
            "bpm": p["bpm"],
            "piste": p["piste"],
            "piste_nom": p["nom"],
            "song_id": song_id,
            "source_url": url,
            "verifie": "Piste basse téléchargée du CDN Songsterr et analysée le 2026-12-16",
            "sous_division": "croches" if sub == 2 else "doubles croches",
            "nb_mesures_riff": nb_r,
            "repetitions": rep,
            "riff_notes": notes_nom,
            "notes_replacees": vers_4_cordes.nb,
            "quantise_16es": deplaces,
            "registre": p["registre"],
            "techniques": p["techniques"],
            "events": [
                {"t": e["t"], "d": e["d"], "c": e["c"], "f": e["f"], "m": e["m"],
                 "staccato": e["s"], "ghost": e["ghost"]}
                for e in riff
            ],
            "tab": tab_ascii(riff, nb_r, sub),
            "tonalite_probable": tonalite_probable(riff),
            "positions_rythme": pos,
            "notes_uniques": [
                {"nom": midi_nom(e["m"]), "c": e["c"], "f": e["f"]} for e in notes_uniques
            ],
            "rythme_tab": tab_ry,
            "rythme_corde": corde_ry,
            "notes_tab": tab_no,
        }
        print("OK %-22s BPM %-4s riff %d mesure(s) x%d  %s" % (
            slug, p["bpm"], nb_r, rep, notes_nom[:60]))
    json.dump(resultats, open(OUT, "w"), ensure_ascii=False, indent=1)
    print("Écrit :", OUT, len(resultats), "morceaux")


if __name__ == "__main__":
    main()
