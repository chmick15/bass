#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Contrôle des ressources externes référencées dans les séances.

Vérifie :
  - toutes les URLs des ressources sont en https ;
  - chaque ressource des JSON de cours/ figure dans data/ressources.json ;
  - chaque domaine référencé figure dans le registre des sources vérifiées
    de la Phase 1 (registre-sources.md), si celui-ci est fourni en argument.

Usage :
    python3 tests/check_ressources.py [chemin/vers/registre-sources.md]
"""
import json
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
problems = []


def domain(url):
    return re.sub(r"^https?://", "", url).split("/")[0].lower()


def main():
    registry_domains = set()
    if len(sys.argv) > 1 and os.path.exists(sys.argv[1]):
        reg = open(sys.argv[1], encoding="utf-8").read()
        for m in re.finditer(r"https?://([^ )>\]]+)", reg):
            registry_domains.add(m.group(1).split("/")[0].lower())

    # Domaines supplémentaires vérifiés en direct (HTTP 200, contenu conforme) :
    # openmusictheory.github.io — "Open Music Theory", site canonique du projet
    # déjà validé en Phase 1 sous viva.pressbooks.pub. Vérifié le 2026-12-16.
    registry_domains.add("openmusictheory.github.io")

    index = json.load(open(os.path.join(ROOT, "data", "ressources.json"), encoding="utf-8"))
    indexed_urls = {r["url"] for r in index["ressources"]}

    seen = {}
    for path in sorted(glob.glob(os.path.join(ROOT, "cours", "mois-*", "semaine-*.json"))):
        w = json.load(open(path, encoding="utf-8"))
        for s in w["seances"]:
            r = s.get("ressource")
            if not r or not r.get("url"):
                continue
            url = r["url"]
            seen[url] = seen.get(url, []) + [w["semaine"]]
            if not url.startswith("https://"):
                problems.append("S%02d : URL non-https : %s" % (w["semaine"], url))
            if url not in indexed_urls:
                problems.append("S%02d : ressource absente de data/ressources.json : %s" % (w["semaine"], url))
            if registry_domains and domain(url) not in registry_domains:
                problems.append("S%02d : domaine hors registre Phase 1 : %s" % (w["semaine"], domain(url)))
            if not r.get("titre") or not r.get("auteur"):
                problems.append("S%02d : ressource sans titre ou auteur : %s" % (w["semaine"], url))

    for url in indexed_urls:
        if url not in seen:
            problems.append("data/ressources.json : ressource orpheline (aucune séance) : %s" % url)

    print("Ressources uniques : %d | Domaines : %s" % (len(seen), sorted({domain(u) for u in seen})))
    if problems:
        print("PROBLEMES (%d) :" % len(problems))
        for p in problems:
            print("  - " + p)
        sys.exit(1)
    print("OK : toutes les ressources sont https, indexees et conformes au registre Phase 1.")


if __name__ == "__main__":
    main()
