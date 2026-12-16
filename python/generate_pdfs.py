#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Génération des 26 supports hebdomadaires PDF de la formation de basse.

Source de vérité : cours/mois-*/semaine-*.json
Sortie : pdf/semaine-XX.pdf (A4, imprimable, en-têtes/pieds de page numérotés)

Usage :
    pip install -r python/requirements.txt
    python3 python/generate_pdfs.py            # régénère les 26 PDF
    python3 python/generate_pdfs.py 1 7 26     # régénère seulement certaines semaines
"""
import json
import glob
import os
import re
import sys

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, KeepTogether, Preformatted, Flowable,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "pdf")

PAGE_W, PAGE_H = A4
MARGIN = 1.9 * cm
CONTENT_W = PAGE_W - 2 * MARGIN

# ---------------------------------------------------------------- palette

INK = colors.HexColor("#2b2822")
SOFT = colors.HexColor("#6b655a")
LINE = colors.HexColor("#ddd8cd")
PANEL = colors.HexColor("#ffffff")
BG_SOFT = colors.HexColor("#f2efe8")
ACCENT = colors.HexColor("#b05c2a")
ACCENT_DARK = colors.HexColor("#8a4520")
ACCENT_SOFT = colors.HexColor("#f3e3d7")
GREEN = colors.HexColor("#3e7d4f")
GREEN_SOFT = colors.HexColor("#e2efe6")
BLUE = colors.HexColor("#3a5f8a")
BLUE_SOFT = colors.HexColor("#e3ebf3")
WARN = colors.HexColor("#a33a2a")
WARN_SOFT = colors.HexColor("#f7e8e5")
TAB_BG = colors.HexColor("#24211c")
TAB_FG = colors.HexColor("#e8e2d5")

MONTH_TITLES = {
    1: "Fondations : sons, notes et rythme",
    2: "Pentatonique, groove et premiers slap",
    3: "Rythmes, accords et styles",
    4: "Harmonie et répertoire",
    5: "Slap funk, blues et tonalité",
    6: "Latin, composition et bilan final",
}

# ---------------------------------------------------------------- styles

S = {}


def build_styles():
    def st(name, **kw):
        S[name] = ParagraphStyle(name, **kw)

    st("cover-week", fontName="Helvetica-Bold", fontSize=34, leading=40,
       textColor=ACCENT_DARK, spaceAfter=4)
    st("cover-title", fontName="Helvetica-Bold", fontSize=20, leading=26,
       textColor=INK, spaceAfter=6)
    st("cover-theme", fontName="Helvetica", fontSize=12.5, leading=18,
       textColor=SOFT, spaceAfter=14)
    st("cover-meta", fontName="Helvetica", fontSize=10.5, leading=15, textColor=SOFT)

    st("h2", fontName="Helvetica-Bold", fontSize=14.5, leading=18,
       textColor=ACCENT_DARK, spaceBefore=14, spaceAfter=6)
    st("h3", fontName="Helvetica-Bold", fontSize=12, leading=15,
       textColor=INK, spaceBefore=10, spaceAfter=4)
    st("body", fontName="Helvetica", fontSize=10, leading=14.5, textColor=INK,
       spaceAfter=5)
    st("body-italic", fontName="Helvetica-Oblique", fontSize=10, leading=14.5,
       textColor=SOFT, spaceAfter=5)
    st("small", fontName="Helvetica", fontSize=9, leading=12.5, textColor=SOFT,
       spaceAfter=3)
    st("box-title", fontName="Helvetica-Bold", fontSize=8.5, leading=11,
       textColor=SOFT, spaceAfter=2)

    st("tab", fontName="Courier-Bold", fontSize=8.2, leading=11.4, textColor=TAB_FG)
    st("cell", fontName="Helvetica", fontSize=9.5, leading=13, textColor=INK)
    st("cell-bold", fontName="Helvetica-Bold", fontSize=9.5, leading=13, textColor=INK)
    st("cell-head", fontName="Helvetica-Bold", fontSize=8.5, leading=11,
       textColor=colors.white)


def esc(s):
    if s is None:
        return ""
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


EMOJI_RE = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u2190-\u21FF\u2B00-\u2BFF\u2022]")


def clean(s):
    """Nettoie les caractères non imprimables en WinAnsi (emojis, flèches...)."""
    if s is None:
        return ""
    s = EMOJI_RE.sub("", s)
    s = s.replace("→", "->").replace("←", "<-").replace("·", "-")
    try:
        s.encode("cp1252")
    except UnicodeEncodeError:
        s = s.encode("cp1252", "ignore").decode("cp1252")
    return s


def P(text, style="body"):
    return Paragraph(clean(esc(text)), S[style])


# ---------------------------------------------------------------- flowables

class Fretboard(Flowable):
    """Diagramme du manche 4 cordes (G-D-A-E), frettes 0-12, noms des notes."""

    def __init__(self, width=CONTENT_W, frets=12):
        Flowable.__init__(self)
        self.width = width
        self.frets = frets
        row_h = 0.52 * cm
        self.height = 4 * row_h + 0.9 * cm
        self.row_h = row_h
        self.label_w = 0.9 * cm

    def wrap(self, availWidth, availHeight):
        return (self.width, self.height)

    def draw(self):
        c = self.canv
        notes = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
        open_midi = {"E": 4, "A": 9, "D": 2, "G": 7}  # indice dans notes : E1=4, A1=9, D2=2, G2=7
        strings = ["G", "D", "A", "E"]
        cell_w = (self.width - self.label_w) / self.frets
        row_h = self.row_h
        top = self.height - 0.5 * cm

        c.setFont("Helvetica-Bold", 10)
        for i, sn in enumerate(strings):
            y = top - i * row_h
            c.setFillColor(INK)
            c.drawString(0.1 * cm, y - 3.5, sn)
        for f in range(self.frets + 1):
            x = self.label_w + f * cell_w
            c.setStrokeColor(INK if f == 0 else LINE)
            c.setLineWidth(2.6 if f == 0 else 0.7)
            c.line(x, top + 0.12 * cm, x, top - 3 * row_h - 0.12 * cm)
            if 0 < f <= self.frets:
                c.setFillColor(SOFT)
                c.setFont("Helvetica", 7.5)
                c.drawCentredString(x + cell_w / 2, top + 0.22 * cm, str(f))
        for i, sn in enumerate(strings):
            y = top - i * row_h
            c.setStrokeColor(INK)
            c.setLineWidth(1.0)
            c.line(self.label_w, y, self.label_w + self.frets * cell_w, y)
            c.setFont("Helvetica", 7.3)
            c.setFillColor(INK)
            for f in range(self.frets + 1):
                name = notes[(open_midi[sn] + f) % 12]
                x = self.label_w + (f * cell_w if f == 0 else (f - 0.5) * cell_w + cell_w / 2)
                if f == 0:
                    x = self.label_w + cell_w / 2
                c.setFillColor(ACCENT_DARK if f in (0, 12) else INK)
                c.drawCentredString(x, y - 3, name)


def boxed(title, body_paragraphs, bg=BLUE_SOFT, border=BLUE):
    rows = [[Paragraph(clean(esc(title)), S["box-title"])]]
    rows += [[p] for p in body_paragraphs]
    t = Table(rows, colWidths=[CONTENT_W])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("LINEBEFORE", (0, 0), (0, -1), 3, border),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def tab_block(tab):
    """Bloc monospace pour les lignes de tabulation ; les commentaires longs
    deviennent une légende qui se replie (évite tout débordement)."""
    tab_lines, caption_lines = [], []
    for line in tab.split("\n"):
        stripped = line.strip()
        if not stripped:
            continue
        is_tab_line = re.match(r"^[GDAE]\|", stripped)
        if is_tab_line or len(line) <= 92:
            tab_lines.append(clean(line))
        else:
            caption_lines.append(clean(stripped))
    elements = []
    if tab_lines:
        pre = Preformatted("\n".join(tab_lines), S["tab"])
        t = Table([[pre]], colWidths=[CONTENT_W])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), TAB_BG),
            ("LEFTPADDING", (0, 0), (-1, -1), 12),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 7),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ]))
        elements.append(t)
    if caption_lines:
        cap = ParagraphStyle("tabcap", parent=S["body-italic"], fontSize=8.5, leading=11.5)
        elements.append(Paragraph("<font color='#6b655a'><i>%s</i></font>"
                                  % esc(" ".join(caption_lines)), cap))
    return Table([[elements]], colWidths=[CONTENT_W]) if len(elements) > 1 else (elements[0] if elements else Spacer(1, 1))


def chips_row(items, bg=ACCENT_SOFT, fg="#8a4520"):
    if not items:
        return None
    cell = "   ".join(
        "<font color='%s'><b>%s</b></font>" % (fg, clean(esc(str(i))))
        for i in items
    )
    t = Table([[Paragraph(cell, S["small"])]], colWidths=[CONTENT_W])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


# ---------------------------------------------------------------- sections

def cover_section(w):
    story = []
    story.append(Paragraph("SEMAINE %02d" % w["semaine"], S["cover-week"]))
    story.append(Paragraph(clean(esc(w["titre"])), S["cover-title"]))
    story.append(Paragraph(clean(esc(w["theme"])), S["cover-theme"]))
    story.append(Paragraph(
        "Mois %d - %s" % (w["mois"], MONTH_TITLES.get(w["mois"], "")), S["cover-meta"]))
    story.append(Spacer(1, 10))

    story.append(Paragraph("Objectifs de la semaine", S["h2"]))
    obj_rows = [["[  ]  " + clean(esc(o))] for o in w.get("objectifs_semaine", [])]
    if obj_rows:
        t = Table(obj_rows, colWidths=[CONTENT_W])
        t.setStyle(TableStyle([
            ("LEFTPADDING", (0, 0), (-1, -1), 4),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ("LINEBELOW", (0, 0), (-1, -2), 0.4, LINE),
        ]))
        story.append(t)

    m = w.get("morceau") or {}
    story.append(Paragraph("Repertoire de la semaine", S["h2"]))
    morceau_inner = [P(m.get("note", "")), P("Fiabilite de la tablature : %s" % m.get("confiance_tab", "-"), "small")]
    for a in m.get("ateliers") or []:
        morceau_inner.append(P("<b>Atelier %s — tempo reel %d BPM</b>" % (a.get("titre", ""), a.get("bpm", 0))))
        morceau_inner.append(P("Riff principal reel (piste Songsterr : %s) :" % a.get("source", ""), "small"))
        morceau_inner.append(tab_block(a["riff_tab"]))
        morceau_inner.append(P("Rythme analyse : %s" % a.get("analyse_rythme", ""), "small"))
        morceau_inner.append(P("Notes analysees : %s" % a.get("analyse_notes", ""), "small"))
        morceau_inner.append(P("Rythme a nu (corde %s a vide) :" % a.get("rythme_corde", ""), "small"))
        morceau_inner.append(tab_block(a["rythme_tab"]))
        morceau_inner.append(P("Notes isolees (noires) :", "small"))
        morceau_inner.append(tab_block(a["notes_tab"]))
        for i, etape in enumerate(a.get("plan") or [], 1):
            morceau_inner.append(P("Etape %d : %s" % (i, etape), "small"))
        if a.get("url"):
            morceau_inner.append(P("Tablature Songsterr : %s" % a["url"], "small"))
    if not (m.get("ateliers") or []):
        pass
    for st in m.get("songsterr") or []:
        morceau_inner.append(P(
            "Tablature interactive avec lecture rythmee (Songsterr, verifiee) : %s — %s" % (st.get("nom", ""), st.get("url", "")),
            "small"))
    story.append(boxed(
        "%s (categorie %s, %s)" % (clean(esc(m.get("nom", "-"))), m.get("categorie", "?"), m.get("type", "?")),
        morceau_inner,
        bg=ACCENT_SOFT, border=ACCENT))

    if w.get("competences_semaine"):
        chips = chips_row([clean(c) for c in w["competences_semaine"]], bg=BLUE_SOFT)
        if chips:
            story.append(Spacer(1, 6))
            story.append(chips)

    story.append(Spacer(1, 8))
    story.append(boxed(
        "Enregistrement hebdomadaire obligatoire",
        [P(w.get("enregistrement_hebdo", "")),
         P("[  ] Enregistrement effectue cette semaine", "cell-bold")],
        bg=GREEN_SOFT, border=GREEN))

    if w.get("bilan"):
        story.append(PageBreak())
        story.append(Paragraph("Bilan : %s" % clean(esc(w["bilan"].get("titre", ""))), S["h2"]))
        for t in w["bilan"].get("tests", []):
            rows = [[Paragraph("<b>%s</b>" % clean(esc(t.get("nom", ""))), S["cell"])],
                    [Paragraph(clean(esc(t.get("contenu", ""))), S["cell"])],
                    [Paragraph("<b>Critere :</b> %s" % clean(esc(t.get("critere", ""))), S["small"])],
                    [Paragraph("[  ] Test realise - resultat : ..............................................", S["cell"])]]
            tb = Table(rows, colWidths=[CONTENT_W])
            tb.setStyle(TableStyle([
                ("BOX", (0, 0), (-1, -1), 0.8, LINE),
                ("BACKGROUND", (0, 0), (-1, 0), BG_SOFT),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            story.append(KeepTogether(tb))
            story.append(Spacer(1, 6))
        if w["bilan"].get("comparaison"):
            story.append(P("Comparaison : " + w["bilan"]["comparaison"], "body-italic"))
        story.append(PageBreak())
    else:
        story.append(PageBreak())
    return story


def seance_section(s, w):
    story = []
    is_fac = s["id"].endswith("-F")
    kind = "Seance facultative" if is_fac else "Seance obligatoire"
    color = BLUE if is_fac else ACCENT

    head = Table(
        [[Paragraph("<font color='white'><b>%s %s</b></font><br/>"
                    "<font color='white' size='8'>%s - %d minutes</font>"
                    % (clean(esc(s["id"])), clean(esc(s["titre"])), kind, s.get("duree_min", 0)),
                    ParagraphStyle("hh", parent=S["h2"], textColor=colors.white, spaceBefore=0, spaceAfter=0))]],
        colWidths=[CONTENT_W])
    head.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), color),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(head)
    story.append(Spacer(1, 5))

    if s.get("repartition"):
        parts = "   -   ".join("%s : %s" % (k, v) for k, v in s["repartition"].items())
        story.append(P(parts, "small"))

    if s.get("objectif"):
        story.append(Spacer(1, 3))
        story.append(boxed("Objectif", [P(s["objectif"])], bg=GREEN_SOFT, border=GREEN))
    if s.get("competence"):
        story.append(P("Competence : " + s["competence"], "body-italic"))
    if s.get("explication"):
        story.append(Paragraph("Explication", S["h3"]))
        story.append(P(s["explication"]))
    if s.get("position_mains"):
        story.append(boxed("Position des mains", [P(s["position_mains"])]))

    if s.get("echauffement"):
        story.append(Paragraph("Echauffement", S["h3"]))
        rows = [[Paragraph("<b>%s</b>" % clean(esc(e["nom"])), S["cell"]),
                 Paragraph(clean(esc(e["contenu"])), S["cell"]),
                 Paragraph(clean(esc(e.get("duree", ""))), S["small"])]
                for e in s["echauffement"]]
        t = Table(rows, colWidths=[0.28 * CONTENT_W, 0.56 * CONTENT_W, 0.16 * CONTENT_W])
        t.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.5, LINE),
            ("BACKGROUND", (0, 0), (0, -1), BG_SOFT),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(t)

    ateliers = (w.get("morceau") or {}).get("ateliers") or []
    if ateliers:
        blob = json.dumps(s, ensure_ascii=False).lower()
        cles = []
        for a in ateliers:
            kw = re.sub(r"[^a-z0-9' ]", " ", a.get("titre", "").lower()).split()
            if any(t in blob for t in kw if len(t) > 3):
                cles.append(a)
        for a in cles:
            ligne = "Atelier morceau de la semaine : %s (%d BPM)" % (a.get("titre", ""), a.get("bpm", 0))
            if a.get("url"):
                ligne += " — tablature Songsterr : %s" % a["url"]
            story.append(boxed("Morceau", [P(ligne, "small")], bg=ACCENT_SOFT, border=ACCENT))

    if s.get("exercices"):
        story.append(Paragraph("Exercices", S["h3"]))
        for ex in s["exercices"]:
            block = []
            block.append(Paragraph("<b>%s</b>" % clean(esc(ex.get("nom", "Exercice"))), S["cell-bold"]))
            if ex.get("description"):
                block.append(P(ex["description"]))
            tab = ex.get("tablature")
            if tab and "|" in tab:
                block.append(Spacer(1, 3))
                block.append(tab_block(tab))
            elif tab:
                block.append(boxed("Tablature", [P(tab)], bg=BG_SOFT, border=LINE))
            if ex.get("diagramme"):
                block.append(boxed("Diagramme / reperes", [P(ex["diagramme"])]))
            meta = []
            if ex.get("tempo_depart"):
                meta.append("Tempo de depart : %d BPM" % ex["tempo_depart"])
            if ex.get("paliers"):
                meta.append("Paliers : " + " -> ".join(str(p) for p in ex["paliers"]) + " BPM")
            if ex.get("repetitions"):
                meta.append("Repetitions : %s" % ex["repetitions"])
            if meta:
                block.append(P("   -   ".join(meta), "small"))
            if ex.get("critere_reussite"):
                block.append(P("[OK] Critere de reussite : " + ex["critere_reussite"], "cell-bold"))
            t = Table([[block]], colWidths=[CONTENT_W])
            t.setStyle(TableStyle([
                ("BOX", (0, 0), (-1, -1), 0.8, LINE),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]))
            story.append(KeepTogether([Spacer(1, 4), t]))
            story.append(Spacer(1, 4))

    if s.get("paliers_seance"):
        story.append(P("<b>Paliers de progression de la seance :</b> "
                       + " -> ".join("%d BPM" % p for p in s["paliers_seance"]), "cell"))

    if s.get("erreurs_frequentes"):
        story.append(Paragraph("Erreurs frequentes et solutions", S["h3"]))
        rows = []
        for e in s["erreurs_frequentes"]:
            rows.append([Paragraph(clean(esc(e["erreur"])), S["cell"]),
                         Paragraph(clean(esc(e["solution"])), S["cell"])])
        t = Table(rows, colWidths=[0.46 * CONTENT_W, 0.54 * CONTENT_W])
        t.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.5, LINE),
            ("BACKGROUND", (0, 0), (0, -1), WARN_SOFT),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(t)

    if s.get("criteres_reussite"):
        story.append(Paragraph("Criteres de reussite", S["h3"]))
        rows = [["[  ]  " + clean(esc(c))] for c in s["criteres_reussite"]]
        t = Table(rows, colWidths=[CONTENT_W])
        t.setStyle(TableStyle([
            ("LEFTPADDING", (0, 0), (-1, -1), 4),
            ("TOPPADDING", (0, 0), (-1, -1), 2.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
        ]))
        story.append(t)

    if s.get("application"):
        story.append(boxed("Application", [P(s["application"])], bg=ACCENT_SOFT, border=ACCENT))

    if s.get("variantes"):
        v = s["variantes"]
        rows = [[Paragraph("<b>Facile</b>", S["cell-bold"]), Paragraph(clean(esc(v.get("facile", ""))), S["cell"])],
                [Paragraph("<b>Normale</b>", S["cell-bold"]), Paragraph(clean(esc(v.get("normale", ""))), S["cell"])],
                [Paragraph("<b>Difficile</b>", S["cell-bold"]), Paragraph(clean(esc(v.get("difficile", ""))), S["cell"])]]
        t = Table(rows, colWidths=[0.18 * CONTENT_W, 0.82 * CONTENT_W])
        t.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.5, LINE),
            ("BACKGROUND", (0, 0), (0, 0), GREEN_SOFT),
            ("BACKGROUND", (0, 1), (0, 1), BLUE_SOFT),
            ("BACKGROUND", (0, 2), (0, 2), WARN_SOFT),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(Paragraph("Variantes", S["h3"]))
        story.append(t)

    if s.get("ressource") and s["ressource"].get("url"):
        r = s["ressource"]
        story.append(boxed(
            "Ressource externe (optionnelle, connexion requise)",
            [P("%s - %s" % (r.get("titre", ""), r.get("auteur", ""))),
             P(r["url"], "small")],
            bg=BG_SOFT, border=LINE))

    story.append(Spacer(1, 12))
    return story


def suivi_section(w):
    story = []
    story.append(Paragraph("Fiche de suivi de la semaine %02d" % w["semaine"], S["h2"]))
    story.append(P("A imprimer et remplir pendant les seances. Cocher chaque seance realisee, noter la date, "
                   "le tempo atteint et une observation.", "body-italic"))

    for s in w["seances"]:
        rows = [
            [Paragraph("[  ] <b>%s</b> - %s" % (clean(esc(s["id"])), clean(esc(s["titre"]))), S["cell"]),
             Paragraph("Date : ....... / ....... / ...........", S["small"]),
             Paragraph("Tempo : ........ BPM", S["small"])],
            [Paragraph("Observations : .......................................................................................", S["small"]),
             "", ""],
            [Paragraph("....................................................................................................................", S["small"]),
             "", ""],
        ]
        t = Table(rows, colWidths=[0.5 * CONTENT_W, 0.28 * CONTENT_W, 0.22 * CONTENT_W])
        t.setStyle(TableStyle([
            ("BOX", (0, 0), (-1, -1), 0.8, LINE),
            ("SPAN", (0, 1), (2, 1)),
            ("SPAN", (0, 2), (2, 2)),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("BACKGROUND", (0, 0), (-1, 0), BG_SOFT),
        ]))
        story.append(KeepTogether(t))
        story.append(Spacer(1, 6))

    story.append(Spacer(1, 6))
    story.append(boxed(
        "Enregistrement hebdomadaire",
        [P(w.get("enregistrement_hebdo", "")),
         P("[  ] Enregistrement effectue   -   Fichier : ..............................................",
           "cell-bold")],
        bg=GREEN_SOFT, border=GREEN))

    story.append(Spacer(1, 8))
    story.append(Paragraph("Bilan personnel de la semaine", S["h3"]))
    lines = []
    for i in range(4):
        lines.append([Paragraph("................................................................................................"
                                "............................................................................", S["cell"])])
    t = Table(lines, colWidths=[CONTENT_W])
    t.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, -2), 0.4, LINE),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
    ]))
    story.append(t)
    return story


def reference_section(w):
    story = [
        Paragraph("Annexe : le manche de reference (E-A-D-G)", S["h2"]),
        P("Accordage : E (corde la plus grave), A, D, G (corde la plus aigue). "
          "Dans les tablatures, la ligne du haut est la corde G. Chaque frette vaut un demi-ton ; "
          "la case 12 redonne la note a vide, une octave plus haut.", "body"),
        Spacer(1, 6),
        Fretboard(),
        Spacer(1, 8),
        P("Reperes : case 5 = unisson de la corde suivante a vide ; case 7 = unisson de la corde precedente. "
          "Points de repere habituels : frettes 3, 5, 7, 9 et 12.", "body-italic"),
    ]
    return story


# ---------------------------------------------------------------- document

def on_page(canvas, doc, week):
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(SOFT)
    canvas.drawString(MARGIN, PAGE_H - 1.15 * cm,
                      "Formation Basse - Semaine %02d : %s" % (week["semaine"], clean(week["titre"]))[:95])
    canvas.drawRightString(PAGE_W - MARGIN, PAGE_H - 1.15 * cm, "Mois %d" % week["mois"])
    canvas.setStrokeColor(LINE)
    canvas.setLineWidth(0.6)
    canvas.line(MARGIN, PAGE_H - 1.3 * cm, PAGE_W - MARGIN, PAGE_H - 1.3 * cm)
    canvas.line(MARGIN, 1.3 * cm, PAGE_W - MARGIN, 1.3 * cm)
    canvas.drawString(MARGIN, 0.95 * cm, "Support imprimable - formation sur 6 mois")
    canvas.drawRightString(PAGE_W - MARGIN, 0.95 * cm, "Page %d" % doc.page)
    canvas.restoreState()


def build_week(w):
    doc = BaseDocTemplate(
        os.path.join(OUT_DIR, "semaine-%02d.pdf" % w["semaine"]),
        pagesize=A4, leftMargin=MARGIN, rightMargin=MARGIN,
        topMargin=1.7 * cm, bottomMargin=1.7 * cm,
        title="Formation Basse - Semaine %02d : %s" % (w["semaine"], w["titre"]),
        author="Formation Basse",
    )
    frame = Frame(MARGIN, 1.7 * cm, CONTENT_W, PAGE_H - 3.4 * cm, id="main")
    doc.addPageTemplates([PageTemplate(id="page", frames=[frame],
                                       onPage=lambda c, d, wk=w: on_page(c, d, wk))])

    story = []
    story += cover_section(w)
    for s in w["seances"]:
        story += seance_section(s, w)
        story.append(PageBreak())
    story += suivi_section(w)
    story.append(PageBreak())
    story += reference_section(w)
    doc.build(story)


def load_weeks():
    weeks = []
    for path in sorted(glob.glob(os.path.join(ROOT, "cours", "mois-*", "semaine-*.json"))):
        with open(path, encoding="utf-8") as f:
            weeks.append(json.load(f))
    weeks.sort(key=lambda w: w["semaine"])
    return weeks


def main():
    build_styles()
    os.makedirs(OUT_DIR, exist_ok=True)
    weeks = load_weeks()
    if len(weeks) != 26:
        raise SystemExit("Attendu 26 semaines, trouve %d" % len(weeks))

    wanted = None
    if len(sys.argv) > 1:
        wanted = {int(a) for a in sys.argv[1:]}

    for w in weeks:
        if wanted and w["semaine"] not in wanted:
            continue
        build_week(w)
        print("semaine-%02d.pdf OK" % w["semaine"])
    print("Termine : %d PDF dans %s" % (len(wanted) if wanted else 26, OUT_DIR))


if __name__ == "__main__":
    main()
