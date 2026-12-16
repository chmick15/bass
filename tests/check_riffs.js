#!/usr/bin/env node
/* Vérifie que chaque tablature de riff (générée depuis Songsterr) est relue
   par le parseur du site avec exactement les temps du riff analysé.
   Usage : node tests/check_riffs.js */
"use strict";
const fs = require("fs");
const path = require("path");

let src = fs.readFileSync(path.join(__dirname, "..", "assets", "js", "app.js"), "utf8");
global.window = { addEventListener() {}, FORMATION: { weeks: [] } };
global.document = { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, getElementById() { return null; } };
global.localStorage = { getItem() { return null; }, setItem() {} };
global.location = { hash: "" };
src = src.replace("})();", "  window.__TEST__ = { parseTab: parseTab };\n})();");
eval(src);
const parseTab = global.window.__TEST__.parseTab;

const riffs = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "songsterr", "riffs.json"), "utf8"));
let ok = 0, ko = 0;
for (const [slug, r] of Object.entries(riffs)) {
  const parsed = parseTab(r.tab);
  const got = [...new Set(parsed.events.map(e => e.time))].sort((a, b) => a - b);
  const want = [...new Set(r.events.map(e => e.t))].sort((a, b) => a - b);
  const same = got.length === want.length && got.every((t, i) => Math.abs(t - want[i]) < 0.01);
  if (same) { ok++; console.log("OK  " + slug + " (" + got.length + " notes)"); }
  else { ko++; console.log("FAIL " + slug + "\n  lu     : " + got.join(",") + "\n  attendu: " + want.join(",")); }
}
console.log(ok + " OK, " + ko + " en échec");
process.exit(ko ? 1 : 0);
