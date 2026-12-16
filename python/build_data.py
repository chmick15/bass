#!/usr/bin/env python3
"""Génère les données du site à partir des fichiers JSON des cours.

Produit :
  - assets/js/data.js   : toutes les semaines intégrées (le site fonctionne en file:// sans serveur)
  - data/programme.json : vue d'ensemble (mois, semaines, thèmes, morceaux)
  - data/ressources.json : index de toutes les ressources externes référencées

Usage : python3 python/build_data.py   (depuis la racine du dépôt)
"""
import json
import glob
import re
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_weeks():
    weeks = []
    for path in sorted(glob.glob(os.path.join(ROOT, "cours", "mois-*", "semaine-*.json"))):
        with open(path, encoding="utf-8") as f:
            weeks.append(json.load(f))
    weeks.sort(key=lambda w: w["semaine"])
    return weeks


def month_title(n):
    titles = {
        1: "Fondations : sons, notes et rythme",
        2: "Pentatonique, groove et premiers slap",
        3: "Rythmes, accords et styles",
        4: "Harmonie et répertoire",
        5: "Slap funk, blues et tonalité",
        6: "Latin, composition et bilan final",
    }
    return titles.get(n, f"Mois {n}")


def collect_ressources(weeks):
    seen = {}
    for w in weeks:
        for s in w["seances"]:
            r = s.get("ressource")
            if r and r.get("url"):
                key = r["url"]
                if key not in seen:
                    seen[key] = {
                        "titre": r.get("titre"),
                        "auteur": r.get("auteur"),
                        "url": r.get("url"),
                        "type": r.get("type"),
                        "verifie": r.get("verifie"),
                        "video_id": r.get("video_id"),
                        "semaines": [w["semaine"]],
                    }
                else:
                    seen[key]["semaines"].append(w["semaine"])
        for st in (w.get("morceau") or {}).get("songsterr") or []:
            key = st["url"]
            if key not in seen:
                seen[key] = {
                    "titre": st.get("titre"),
                    "auteur": "Songsterr (communauté)",
                    "url": st.get("url"),
                    "type": "tablature",
                    "verifie": "Page Songsterr ouverte et vérifiée le 2026-12-16",
                    "video_id": None,
                    "semaines": [w["semaine"]],
                }
            else:
                seen[key]["semaines"].append(w["semaine"])
    return sorted(seen.values(), key=lambda r: (r["auteur"] or "").lower())


def build_programme(weeks):
    months = []
    for n in range(1, 7):
        mw = [w for w in weeks if w["mois"] == n]
        months.append({
            "mois": n,
            "titre": month_title(n),
            "semaines": [
                {
                    "semaine": w["semaine"],
                    "titre": w["titre"],
                    "theme": w["theme"],
                    "morceau": w["morceau"]["nom"],
                    "categorie_morceau": w["morceau"]["categorie"],
                    "bilan": bool(w.get("bilan")),
                }
                for w in mw
            ],
        })
    return {"formation": "Basse électrique — 6 mois", "mois": months}


def js_string(s):
    if s is None:
        return "null"
    return json.dumps(s, ensure_ascii=False)


def main():
    weeks = load_weeks()
    if len(weeks) != 26:
        raise SystemExit(f"Attendu 26 semaines, trouvé {len(weeks)}")

    programme = build_programme(weeks)
    ressources = collect_ressources(weeks)

    with open(os.path.join(ROOT, "data", "programme.json"), "w", encoding="utf-8") as f:
        json.dump(programme, f, ensure_ascii=False, indent=2)
    with open(os.path.join(ROOT, "data", "ressources.json"), "w", encoding="utf-8") as f:
        json.dump({"ressources": ressources}, f, ensure_ascii=False, indent=2)

    lines = ["/* Généré par python/build_data.py — ne pas éditer à la main. */",
             "window.FORMATION = {"]
    lines.append('"mois":' + json.dumps(programme["mois"], ensure_ascii=False) + ",")
    lines.append('"ressources":' + json.dumps(ressources, ensure_ascii=False) + ",")
    lines.append('"semaines":[')
    for i, w in enumerate(weeks):
        lines.append(json.dumps(w, ensure_ascii=False) + ("," if i < len(weeks) - 1 else ""))
    lines.append("]};")
    with open(os.path.join(ROOT, "assets", "js", "data.js"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    n_seances = sum(len(w["seances"]) for w in weeks)
    n_ress = len(ressources)
    size = os.path.getsize(os.path.join(ROOT, "assets", "js", "data.js"))
    print(f"OK : 26 semaines, {n_seances} séances, {n_ress} ressources, data.js {size/1024:.0f} Ko")


if __name__ == "__main__":
    main()
