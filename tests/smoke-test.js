#!/usr/bin/env node
/* Test de fumée du site : rend toutes les pages et les 130 séances avec un mini-DOM.
   Vérifie aussi : liens internes, persistance après rechargement, import/export,
   lisibilité des tablatures.
   Usage : node tests/smoke-test.js  (depuis la racine du dépôt) */

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");

/* ---------- Mini-DOM ---------- */

function makeElement(key) {
  const el = {
    _key: key,
    innerHTML: "",
    textContent: "",
    value: "",
    files: null,
    href: "",
    download: "",
    _blobContent: null,
    style: {},
    _classes: new Set(),
    _handlers: {},
    classList: {
      add(c) { el._classes.add(c); },
      remove(c) { el._classes.delete(c); },
      toggle(c) { el._classes.has(c) ? el._classes.delete(c) : el._classes.add(c); },
      contains(c) { return el._classes.has(c); },
    },
    addEventListener(ev, fn) { el._handlers[ev] = fn; },
    removeEventListener() {},
    getAttribute() { return null; },
    setAttribute() {},
    click() {
      if (el._onClick) el._onClick();
    },
    appendChild() {},
    removeChild() {},
  };
  return el;
}

const elements = {};
function getEl(sel) {
  if (!elements[sel]) elements[sel] = makeElement(sel);
  return elements[sel];
}

const storage = {};
global.localStorage = {
  getItem: (k) => (k in storage ? storage[k] : null),
  setItem: (k, v) => { storage[k] = String(v); },
  removeItem: (k) => { delete storage[k]; },
};

global.location = { hash: "#/" };
global.window = {
  FORMATION: undefined,
  addEventListener(ev, fn) { if (ev === "hashchange") global._onHash = fn; },
  scrollTo() {},
};
global.document = {
  querySelector(sel) { return getEl(sel); },
  querySelectorAll() { return []; },
  createElement(tag) { return makeElement("created:" + tag); },
  addEventListener(ev, fn) { if (ev === "DOMContentLoaded") global._onReady = fn; },
  body: makeElement("body"),
};

/* Stubs pour l'export (Blob / URL / a.download) */
let lastExportPayload = null;
global.Blob = function (parts) { this._content = parts.join(""); };
global.URL = {
  createObjectURL(blob) { lastExportPayload = blob._content; return "blob:stub"; },
  revokeObjectURL() {},
};
/* Stub FileReader pour l'import */
global.FileReader = function () {
  this.readAsText = function (file) {
    this.result = file._content;
    if (this.onload) this.onload();
  };
};

/* ---------- Chargement des scripts ---------- */

eval(fs.readFileSync(path.join(ROOT, "assets", "js", "data.js"), "utf8"));
const F = global.window.FORMATION;
if (!F || !F.semaines || F.semaines.length !== 26) {
  console.error("ÉCHEC : data.js ne définit pas 26 semaines.");
  process.exit(1);
}
eval(fs.readFileSync(path.join(ROOT, "assets", "js", "app.js"), "utf8"));

if (typeof global._onReady !== "function") {
  console.error("ÉCHEC : app.js n'a pas enregistré DOMContentLoaded.");
  process.exit(1);
}
global._onReady();

/* ---------- Assertions ---------- */

let failures = [];
function check(cond, label) {
  if (!cond) failures.push(label);
}

function renderHash(hash) {
  global.location.hash = hash;
  global._onHash();
  return getEl("#main").innerHTML;
}

/* ===== 1-2. Pages, semaines, séances ===== */

const pages = {
  "#/": ["Formation Basse", "progression globale", "Comment utiliser ce site"],
  "#/programme": ["Programme des 26 semaines", "Mois 1", "Mois 6"],
  "#/tableau-de-bord": ["Tableau de bord", "Progression par semaine", "Bilans mensuels"],
  "#/ressources": ["Bibliothèque de ressources"],
  "#/reference": ["Le manche de la basse", "Notes par corde"],
};
Object.keys(pages).forEach((h) => {
  const html = renderHash(h);
  pages[h].forEach((needle) => check(html.includes(needle), `page ${h} : "${needle}" absent`));
});

let weekFail = 0;
for (let n = 1; n <= 26; n++) {
  const html = renderHash("#/semaine/" + n);
  const ok =
    html.includes("Objectifs de la semaine") &&
    html.includes("Séances") &&
    html.includes("Enregistrement hebdomadaire");
  if (!ok) { weekFail++; failures.push(`semaine ${n} : rendu incomplet`); }
}
check(weekFail === 0, `${weekFail} semaines incomplètes`);

let seanceFail = 0;
F.semaines.forEach((w) => {
  w.seances.forEach((s) => {
    const html = renderHash("#/seance/" + s.id);
    const ok =
      html.includes("Objectif de la séance") &&
      html.includes("Explication") &&
      html.includes("Position des mains") &&
      html.includes("Exercices") &&
      html.includes("Critères de réussite") &&
      html.includes("Variantes") &&
      html.includes("Mes notes personnelles");
    if (!ok) { seanceFail++; failures.push(`séance ${s.id} : rendu incomplet`); }
  });
});
check(seanceFail === 0, `${seanceFail} séances incomplètes`);

/* ===== 4. Liens internes : toutes les cibles #/ du site résolvent ===== */

const internalLinks = new Set();
function collectLinks() {
  const html = getEl("#main").innerHTML;
  const re = /href="(#[^"]+)"/g;
  let m;
  while ((m = re.exec(html))) internalLinks.add(m[1]);
}
["#/", "#/programme", "#/tableau-de-bord", "#/ressources", "#/reference"].forEach((h) => {
  renderHash(h); collectLinks();
});
for (let n = 1; n <= 26; n++) { renderHash("#/semaine/" + n); collectLinks(); }
F.semaines.forEach((w) => w.seances.forEach((s) => { renderHash("#/seance/" + s.id); collectLinks(); }));

let deadLinks = [];
internalLinks.forEach((link) => {
  const html = renderHash(link);
  if (html.includes("introuvable")) deadLinks.push(link);
  renderHash("#/");
});
check(deadLinks.length === 0, `liens internes morts : ${deadLinks.join(", ")}`);
check(internalLinks.size >= 150, `seulement ${internalLinks.size} liens internes collectés`);

/* ===== 6. Cases à cocher et sauvegarde ===== */

renderHash("#/seance/S01-A1");
getEl("#toggleDone")._handlers.click();
const saved1 = JSON.parse(storage["formation-basse-progress-v1"]);
check(saved1.seances["S01-A1"].done === true, "clic 'réalisée' non persisté");
check(typeof saved1.seances["S01-A1"].date === "string", "date de réalisation absente");

/* Persistance après rechargement : ré-évaluation complète de app.js */
eval(fs.readFileSync(path.join(ROOT, "assets", "js", "app.js"), "utf8"));
global._onReady();
const w1html = renderHash("#/semaine/1");
check(w1html.includes("✓"), "état 'réalisée' perdu après rechargement");

/* Décochage */
renderHash("#/seance/S01-A1");
getEl("#toggleDone")._handlers.click();
check(JSON.parse(storage["formation-basse-progress-v1"]).seances["S01-A1"].done === false, "décochage non persisté");

/* Note de semaine */
renderHash("#/semaine/2");
getEl("#weekNote").value = "Test bilan semaine";
getEl("#saveWeekNote")._handlers.click();
const wk = JSON.parse(storage["formation-basse-progress-v1"]).semaines["2"];
check(wk && wk.note === "Test bilan semaine", "note de semaine non persistée");

/* Note + tempo de séance */
renderHash("#/seance/S02-A1");
getEl("#noteInput").value = "Note test";
getEl("#tempoInput").value = "80";
getEl("#saveNote")._handlers.click();
const st2 = JSON.parse(storage["formation-basse-progress-v1"]).seances["S02-A1"];
check(st2.note === "Note test" && st2.tempo === 80, "note/tempo de séance non persistés");

/* ===== 7. Export / import ===== */

/* Réinitialisation via le tableau de bord */
renderHash("#/tableau-de-bord");
getEl("#resetBtn")._handlers.click();
let afterReset = JSON.parse(storage["formation-basse-progress-v1"]);
check(Object.keys(afterReset.seances).length === 0 || !afterReset.seances["S02-A1"], "réinitialisation ineffective");

/* Export : la charge contient la progression */
getEl("#noteInput").value = "";
renderHash("#/seance/S03-A1");
getEl("#noteInput").value = "Export test";
getEl("#tempoInput").value = "70";
getEl("#saveNote")._handlers.click();
renderHash("#/tableau-de-bord");
getEl("#exportBtn2")._handlers.click();
check(lastExportPayload !== null, "aucune donnée exportée");
let exportData = null;
try { exportData = JSON.parse(lastExportPayload); } catch (e) { /* géré plus bas */ }
check(exportData && exportData.application === "formation-basse" && exportData.progression, "charge d'export invalide");
check(exportData && exportData.progression.seances["S03-A1"].note === "Export test", "note absente de l'export");

/* Import : le fichier importé remplace la progression */
const payloadToImport = JSON.stringify({
  application: "formation-basse",
  version: 1,
  progression: {
    version: 1,
    seances: { "S10-A1": { done: true, date: "2026-02-01", note: "importé", tempo: 88 } },
    semaines: {},
    bilans: {},
  },
});
const importInput = getEl("#importFile2");
importInput.files = [{ _content: payloadToImport }];
importInput._handlers.change();
let imported = JSON.parse(storage["formation-basse-progress-v1"]);
check(imported.seances["S10-A1"] && imported.seances["S10-A1"].done === true, "import non appliqué");
check(imported.seances["S03-A1"] === undefined, "import n'a pas remplacé l'ancienne progression");
const importedHtml = renderHash("#/seance/S10-A1");
check(importedHtml.includes("Séance réalisée le"), "état importé non visible dans l'UI");

/* Import depuis le menu latéral aussi branché */
const importInputSidebar = getEl("#importFile");
check(typeof importInputSidebar._handlers.change === "function", "import du menu latéral non branché");

/* ===== 8. Tablatures lisibles : 4 cordes présentes dans les blocs rendus ===== */

let tabChecks = 0, tabFails = 0;
F.semaines.forEach((w) => {
  w.seances.forEach((s) => {
    s.exercices.forEach((ex) => {
      const t = ex.tablature;
      if (typeof t === "string" && /^\s*[GDAE]\|/m.test(t)) {
        tabChecks++;
        const html = renderHash("#/seance/" + s.id);
        if (!html.includes("tab-block")) { tabFails++; failures.push(`séance ${s.id} : aucun bloc de tablature rendu`); }
        const stringLines = t.split("\n").map((l) => l.trim()).filter((l) => /^[GDAE]\|/.test(l));
        const plainHtml = html.replace(/<[^>]+>/g, "");
        if (stringLines.length === 0) { tabFails++; failures.push(`séance ${s.id} : tablature sans ligne de corde`); }
        stringLines.forEach((line) => {
          if (!plainHtml.includes(line.slice(0, 12))) {
            tabFails++;
            failures.push(`séance ${s.id} : ligne '${line.slice(0, 12)}…' absente du rendu`);
          }
        });
      }
    });
  });
});
check(tabChecks > 100, `seulement ${tabChecks} tablatures détectées dans les données`);
check(tabFails === 0, `${tabFails} problèmes de rendu de tablature`);

/* ===== Échappement HTML ===== */

let xss = false;
F.semaines.forEach((w) => w.seances.forEach((s) => {
  const html = renderHash("#/seance/" + s.id);
  if (/<script/i.test(html)) xss = true;
}));
check(!xss, "HTML brut non échappé dans le rendu");

/* IDs uniques */
const ids = [];
F.semaines.forEach((w) => w.seances.forEach((s) => ids.push(s.id)));
check(new Set(ids).size === 130, "IDs de séance non uniques");

/* ---------- Résultat ---------- */

if (failures.length) {
  console.error("ÉCHEC (" + failures.length + ") :");
  failures.forEach((f) => console.error("  - " + f));
  process.exit(1);
} else {
  console.log("OK : 5 pages, 26 semaines, 130 séances, " + internalLinks.size +
    " liens internes, " + tabChecks + " tablatures ; sauvegarde, rechargement, import/export vérifiés.");
}
