#!/usr/bin/env node
/* Test de fumée du site : rend toutes les pages et les 130 séances avec un mini-DOM.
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
    style: {},
    children: [],
    get outerHTML() { return this.textContent; },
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
    click() {},
    appendChild() {},
    removeChild() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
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

/* Toutes les pages */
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

/* Les 26 semaines */
let weekFail = 0;
for (let n = 1; n <= 26; n++) {
  const html = renderHash("#/semaine/" + n);
  const ok =
    html.includes("Objectifs de la semaine") &&
    html.includes("Séances") &&
    html.includes("Enregistrement hebdomadaire") &&
    (html.match(/#/g) || []).length > 5;
  if (!ok) { weekFail++; failures.push(`semaine ${n} : rendu incomplet`); }
}
check(weekFail === 0, `${weekFail} semaines incomplètes`);

/* Les 130 séances */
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
      html.includes("Mes notes personnelles") &&
      html.includes("Métronome intégré") &&
      html.includes("Enregistreur") &&
      html.includes("Strudel");
    if (!ok) { seanceFail++; failures.push(`séance ${s.id} : rendu incomplet`); }
  });
});
check(seanceFail === 0, `${seanceFail} séances incomplètes`);

/* Métronome : boutons de palier cliquables sur les séances qui en ont */
const palierIds = [];
F.semaines.forEach((w) => w.seances.forEach((s) => {
  const has = (s.exercices || []).some((ex) => (ex.paliers || []).length) || (s.paliers_seance || []).length;
  if (has) palierIds.push(s.id);
}));
check(palierIds.length >= 100, `seulement ${palierIds.length} séances avec paliers cliquables`);
const palierHtml = renderHash("#/seance/" + palierIds[0]);
check(palierHtml.includes("bpm-play"), "aucun bouton bpm-play rendu");
check(palierHtml.includes('data-bpm="'), "aucun data-bpm sur les paliers");
renderHash("#/seance/S01-A1");
check(getEl("#main").innerHTML.includes("metroPlay"), "métronome absent de la séance");
check(getEl("#main").innerHTML.includes("recorderBox"), "enregistreur absent de la séance");
check(getEl("#main").innerHTML.includes("strudelCopy"), "bloc Strudel absent de la séance");

/* Ressources : précises, typées et datées */
let resFail = 0;
F.semaines.forEach((w) => w.seances.forEach((s) => {
  if (!s.ressource) return;
  const r = s.ressource;
  if (!r.url || !r.titre || !r.verifie || !r.type) { resFail++; failures.push(`ressource ${s.id} incomplète`); }
  if (r.type === "video" && !r.video_id) { resFail++; failures.push(`vidéo ${s.id} sans video_id`); }
  if (r.url.replace(/\/$/, "") === "https://www.songsterr.com") {
    resFail++; failures.push(`ressource générique ${s.id} : ${r.url}`);
  }
}));
check(resFail === 0, `${resFail} ressources non conformes`);
const videoSeance = F.semaines.flatMap((w) => w.seances).find((s) => s.ressource && s.ressource.type === "video");
const videoHtml = renderHash("#/seance/" + videoSeance.id);
check(videoHtml.includes("video-thumb"), "miniature vidéo absente");
check(videoHtml.includes("youtube-nocookie"), "lecteur au clic youtube-nocookie absent");

/* Recherche : page, filtres et résultats */
const searchHtml = renderHash("#/recherche");
check(searchHtml.includes("Recherche dans la formation"), "page recherche non rendue");
getEl("#q").value = "slap";
getEl("#q")._handlers.input();
const results = getEl("#qResults").innerHTML;
check(results.includes("#/seance/S08-A1"), "recherche 'slap' ne trouve pas S08-A1");
renderHash("#/recherche");
getEl("#qMois").value = "1";
getEl("#qEtat").value = "faites";
getEl("#qType").value = "obligatoire";
getEl("#qMois")._handlers.change();
check(getEl("#qResults").innerHTML.includes("trouvée"), "résultat de recherche filtrée absent");
renderHash("#/recherche");
getEl("#qReset")._handlers.click();
check(getEl("#qResults").innerHTML.includes("trouvée"), "réinitialisation de recherche cassée");

/* Tablatures : présence de blocs dans le rendu */
renderHash("#/seance/S01-A1");
check(getEl("#main").innerHTML.includes("tab-block"), "aucun bloc de tablature rendu en S01-A1");

/* Interaction : marquer une séance réalisée puis vérifier la persistance */
renderHash("#/seance/S01-A1");
getEl("#toggleDone")._handlers.click();
check(JSON.parse(storage["formation-basse-progress-v1"]).seances["S01-A1"].done === true, "clic 'réalisée' non persisté");
getEl("#saveNote")._handlers.click();
const savedState = JSON.parse(storage["formation-basse-progress-v1"]).seances["S01-A1"];

/* Interaction : note de semaine */
renderHash("#/semaine/2");
getEl("#weekNote").value = "Test bilan semaine";
getEl("#saveWeekNote")._handlers.click();
const wk = JSON.parse(storage["formation-basse-progress-v1"]).semaines["2"];
check(wk && wk.note === "Test bilan semaine", "note de semaine non persistée");

/* Interaction : note + tempo de séance */
renderHash("#/seance/S02-A1");
getEl("#noteInput").value = "Note test";
getEl("#tempoInput").value = "80";
getEl("#saveNote")._handlers.click();
const st2 = JSON.parse(storage["formation-basse-progress-v1"]).seances["S02-A1"];
check(st2.note === "Note test" && st2.tempo === 80, "note/tempo de séance non persistés");

/* Échappement HTML : aucun "<script" injecté depuis les données */
let xss = false;
F.semaines.forEach((w) => w.seances.forEach((s) => {
  const html = renderHash("#/seance/" + s.id);
  if (/<script/i.test(html)) xss = true;
}));
check(!xss, "HTML brut non échappé dans le rendu");

/* IDs de séance uniques */
const ids = [];
F.semaines.forEach((w) => w.seances.forEach((s) => ids.push(s.id)));
check(new Set(ids).size === 130, "IDs de séance non uniques");

/* ---------- Résultat ---------- */

if (failures.length) {
  console.error("ÉCHEC (" + failures.length + ") :");
  failures.forEach((f) => console.error("  - " + f));
  process.exit(1);
} else {
  console.log("OK : 6 pages (dont recherche), 26 semaines, 130 séances rendues ; métronome, enregistreur, Strudel, lecteurs vidéo au clic et recherche présents ; ressources précises et datées ; sauvegarde, note et tempo persistés ; aucun problème d'échappement.");
}
