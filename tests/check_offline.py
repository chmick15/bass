#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Contrôle hors-ligne du site : aucune dépendance réseau pour fonctionner.

Vérifie :
  - index.html : scripts et styles en chemins relatifs uniquement ;
  - style.css : aucun @import ni url(http...) ;
  - app.js : aucun fetch/XHR/WebSocket/import dynamique ;
  - data.js : les URLs présentes ne sont que des contenus (ressources externes
    optionnelles), jamais chargées par le site.

Usage : python3 tests/check_offline.py
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
problems = []

# --- index.html : balises script/link ---
html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
for m in re.finditer(r'<(?:script|link)[^>]+(?:src|href)="([^"]+)"', html):
    ref = m.group(1)
    if ref.startswith(("http://", "https://", "//")):
        problems.append("index.html : ressource distante '%s'" % ref)
    if not ref.startswith(("assets/", "data:", "#")):
        problems.append("index.html : référence inattendue '%s'" % ref)

# --- style.css ---
css = open(os.path.join(ROOT, "assets", "css", "style.css"), encoding="utf-8").read()
if "@import" in css:
    problems.append("style.css : @import présent")
for m in re.finditer(r"url\(\s*['\"]?([^'\")]+)", css):
    ref = m.group(1)
    if ref.startswith(("http://", "https://", "//")):
        problems.append("style.css : url distante '%s'" % ref)

# --- app.js : aucun accès réseau ---
app = open(os.path.join(ROOT, "assets", "js", "app.js"), encoding="utf-8").read()
for pattern, label in [
    (r"\bfetch\s*\(", "fetch()"),
    (r"XMLHttpRequest", "XMLHttpRequest"),
    (r"WebSocket", "WebSocket"),
    (r"\bimport\s*\(", "import dynamique"),
    (r"<script", "injection de script"),
    (r"navigator\.sendBeacon", "sendBeacon"),
]:
    if re.search(pattern, app):
        problems.append("app.js : %s présent" % label)

# --- data.js : URLs = contenus uniquement ---
data = open(os.path.join(ROOT, "assets", "js", "data.js"), encoding="utf-8").read()
urls_in_data = set(re.findall(r'https?://[^"\\ ]+', data))
# elles doivent uniquement apparaître dans des champs "url" de ressources
for m in re.finditer(r'"url"\s*:\s*"([^"]+)"', data):
    pass
url_fields = set(re.findall(r'"url"\s*:\s*"(https?://[^"]+)"', data))
orphans = urls_in_data - url_fields
if orphans:
    problems.append("data.js : URLs hors champ 'url' : %s" % sorted(orphans)[:3])

if problems:
    print("PROBLEMES (%d) :" % len(problems))
    for p in problems:
        print("  - " + p)
    sys.exit(1)
print("OK : site 100%% hors-ligne (0 dependance reseau). %d URLs de ressources = contenus optionnels only." % len(url_fields))
