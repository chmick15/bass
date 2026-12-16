/* ============================================================
   Formation Basse — application (JavaScript vanilla)
   Fonctionne en file:// sans serveur : les données sont dans data.js.
   ============================================================ */
(function () {
  "use strict";

  var FORMATION = window.FORMATION;
  var WEEKS = FORMATION.semaines;
  var MONTHS = FORMATION.mois;
  var STORE_KEY = "formation-basse-progress-v1";

  /* ---------------- Utilitaires ---------------- */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    if (s === null || s === undefined) return "";
    return String(s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function weekByNum(n) {
    n = parseInt(n, 10);
    for (var i = 0; i < WEEKS.length; i++) if (WEEKS[i].semaine === n) return WEEKS[i];
    return null;
  }

  function seanceById(id) {
    for (var i = 0; i < WEEKS.length; i++) {
      var w = WEEKS[i];
      for (var j = 0; j < w.seances.length; j++) {
        if (w.seances[j].id === id) return { seance: w.seances[j], week: w };
      }
    }
    return null;
  }

  function nextSeanceId(id) {
    var all = [];
    WEEKS.forEach(function (w) { w.seances.forEach(function (s) { all.push(s.id); }); });
    var idx = all.indexOf(id);
    return idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null;
  }
  function prevSeanceId(id) {
    var all = [];
    WEEKS.forEach(function (w) { w.seances.forEach(function (s) { all.push(s.id); }); });
    var idx = all.indexOf(id);
    return idx > 0 ? all[idx - 1] : null;
  }

  function toast(msg) {
    var t = $("#toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "toast";
      t.id = "toast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  /* ---------------- Stockage de la progression ---------------- */

  var store = load();

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return { seances: {}, semaines: {}, bilans: {}, version: 1 };
      var data = JSON.parse(raw);
      if (!data.seances) data.seances = {};
      if (!data.semaines) data.semaines = {};
      if (!data.bilans) data.bilans = {};
      data.version = 1;
      return data;
    } catch (e) {
      return { seances: {}, semaines: {}, bilans: {}, version: 1 };
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
      return true;
    } catch (e) {
      toast("Sauvegarde impossible : " + e.message);
      return false;
    }
  }

  function seanceState(id) {
    if (!store.seances[id]) store.seances[id] = { done: false, date: null, note: "", tempo: null };
    return store.seances[id];
  }

  function isSeanceDone(id) { return !!(store.seances[id] && store.seances[id].done); }

  function weekStats(w) {
    var done = 0;
    w.seances.forEach(function (s) { if (isSeanceDone(s.id)) done++; });
    return { done: done, total: w.seances.length };
  }

  function globalStats() {
    var done = 0, total = 0;
    WEEKS.forEach(function (w) {
      var st = weekStats(w);
      done += st.done;
      total += st.total;
    });
    return { done: done, total: total, pct: total ? Math.round(done * 100 / total) : 0 };
  }

  function updateTopbar() {
    var g = globalStats();
    $("#topbarProgress").textContent = "🎯 " + g.done + "/" + g.total + " séances (" + g.pct + " %)";
  }

  /* ---------------- Rendu des tablatures ---------------- */

  var STRING_CLASS = { G: "str-g", D: "str-d", A: "str-a", E: "str-e" };

  function renderTab(tab) {
    if (!tab) return "";
    var lines = tab.split("\n");
    var html = '<div class="tab-block">';
    lines.forEach(function (line) {
      var m = line.match(/^\s*([GDAE])\|(.*)$/);
      if (m) {
        html += '<span class="' + STRING_CLASS[m[1]] + '">' + esc(m[1]) + "|</span>" + esc(m[2]) + "\n";
      } else if (line.trim()) {
        html += esc(line) + "\n";
      }
    });
    html += "</div>";
    return html;
  }

  /* ---------------- Diagramme du manche (SVG) ---------------- */

  var NOTES_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  var OPEN_MIDI = { E: 28, A: 33, D: 38, G: 43 }; // E1, A1, D2, G2

  function noteName(stringName, fret) {
    return NOTES_SHARP[(OPEN_MIDI[stringName] + fret) % 12];
  }

  function fretboardSVG(opts) {
    opts = opts || {};
    var maxFret = opts.maxFret || 12;
    var highlights = opts.highlights || {}; // { "E3": "#b05c2a", ... }
    var cellW = 54, cellH = 34, leftPad = 34, topPad = 26;
    var width = leftPad + maxFret * cellW + 20;
    var height = topPad + 4 * cellH + 30;
    var strings = ["G", "D", "A", "E"];

    var svg = '<svg class="fretboard" width="' + width + '" height="' + height +
      '" viewBox="0 0 ' + width + " " + height + '" xmlns="http://www.w3.org/2000/svg">';

    for (var f = 0; f <= maxFret; f++) {
      var x = leftPad + f * cellW;
      if (f === 0) {
        svg += '<line class="nut" x1="' + x + '" y1="' + topPad + '" x2="' + x + '" y2="' + (topPad + 4 * cellH) + '"/>';
      } else {
        svg += '<line class="fret-line" x1="' + x + '" y1="' + topPad + '" x2="' + x + '" y2="' + (topPad + 4 * cellH) + '"/>';
      }
      if (f > 0) {
        svg += '<text class="fret-label" x="' + (x + cellW / 2) + '" y="' + (topPad + 4 * cellH + 16) + '" text-anchor="middle">' + f + "</text>";
      }
    }
    [3, 5, 7, 9].forEach(function (f) {
      var cx = leftPad + (f - 0.5) * cellW;
      svg += '<circle class="marker" cx="' + cx + '" cy="' + (topPad + 2 * cellH) + '" r="5"/>';
    });
    svg += '<circle class="marker" cx="' + (leftPad + 11.5 * cellW) + '" cy="' + (topPad + cellH) + '" r="5"/>';
    svg += '<circle class="marker" cx="' + (leftPad + 11.5 * cellW) + '" cy="' + (topPad + 3 * cellH) + '" r="5"/>';

    strings.forEach(function (sn, i) {
      var y = topPad + i * cellH + cellH / 2;
      svg += '<line class="string-line" x1="' + leftPad + '" y1="' + y + '" x2="' + (leftPad + maxFret * cellW) + '" y2="' + y + '"/>';
      svg += '<text class="string-label" x="10" y="' + (y + 5) + '">' + sn + "</text>";
      for (var fr = 0; fr <= maxFret; fr++) {
        var name = noteName(sn, fr);
        var key = sn + fr;
        var cx = leftPad + (fr === 0 ? 0 : fr - 0.5) * cellW + (fr === 0 ? 0 : 0);
        cx = fr === 0 ? leftPad : leftPad + (fr - 0.5) * cellW;
        var isHi = highlights[key];
        if (isHi) {
          svg += '<circle class="note' + (fr === 0 ? " open" : "") + '" cx="' + cx + '" cy="' + y + '" r="12" fill="' + isHi + '"/>';
          svg += '<text class="note-text" x="' + cx + '" y="' + (y + 4) + '" text-anchor="middle">' + name + "</text>";
        } else {
          svg += '<text x="' + cx + '" y="' + (y + 4) + '" text-anchor="middle" font-size="10" fill="#9a938510">' + "" + "</text>";
        }
      }
    });
    svg += "</svg>";
    return svg;
  }

  /* ---------------- Composants de séance ---------------- */

  function chip(text, cls) {
    return '<span class="chip ' + (cls || "") + '">' + esc(text) + "</span>";
  }

  function renderExercice(ex, idx) {
    var html = '<div class="exercice">';
    html += "<h4>" + esc(ex.nom || ("Exercice " + (idx + 1))) + "</h4>";
    if (ex.description) html += "<p>" + esc(ex.description) + "</p>";
    if (ex.tablature && ex.tablature !== "libre" && ex.tablature.indexOf("|") >= 0) {
      html += renderTab(ex.tablature);
    } else if (ex.tablature) {
      html += '<div class="info-box"><div class="box-title">Tablature</div>' + esc(ex.tablature) + "</div>";
    }
    if (ex.diagramme) {
      html += '<div class="info-box"><div class="box-title">Diagramme / repères</div>' + esc(ex.diagramme) + "</div>";
    }
    var meta = [];
    if (ex.tempo_depart) meta.push("Tempo de départ : <strong>" + esc(ex.tempo_depart) + " BPM</strong>");
    if (ex.paliers && ex.paliers.length) {
      meta.push("Paliers : " + ex.paliers.map(function (p) { return chip(p + " BPM", "accent"); }).join(""));
    }
    if (ex.repetitions) meta.push("Répétitions : <strong>" + esc(ex.repetitions) + "</strong>");
    if (meta.length) html += '<div class="paliers-meta"><p>' + meta.join(" &nbsp;·&nbsp; ") + "</p></div>";
    if (ex.critere_reussite) {
      html += '<div class="critere"><strong>✔ Critère de réussite :</strong> ' + esc(ex.critere_reussite) + "</div>";
    }
    html += "</div>";
    return html;
  }

  function renderSeance(id) {
    var found = seanceById(id);
    if (!found) return "<p class='empty'>Séance introuvable.</p>";
    var s = found.seance, w = found.week;
    var st = seanceState(id);
    var isFac = id.indexOf("-F") === id.length - 2;

    var html = "";
    html += '<div class="breadcrumb">' +
      '<a href="#/programme">Programme</a> › ' +
      '<a href="#/semaine/' + w.semaine + '">Semaine ' + pad2(w.semaine) + "</a> › " +
      esc(s.titre) + "</div>";

    html += '<div class="seance-header">';
    html += chip(isFac ? "Séance facultative" : "Séance obligatoire", isFac ? "blue" : "accent");
    html += chip(w.semaine + " min".replace(" min", "") === w.semaine ? "" : "", "");
    html += chip(s.duree_min + " minutes");
    html += "<h1>" + esc(s.titre) + "</h1>";
    html += '<div class="meta">' + esc(id) + " · Semaine " + w.semaine + " · " + esc(w.titre) + "</div>";
    if (s.repartition) {
      html += '<div class="repartition">';
      Object.keys(s.repartition).forEach(function (k) {
        html += chip(k + " : " + s.repartition[k]);
      });
      html += "</div>";
    }
    html += '<div class="seance-complete-box">';
    html += '<button class="btn ' + (st.done ? "done" : "btn-primary") + '" id="toggleDone">' +
      (st.done ? "✓ Séance réalisée le " + esc(st.date || "?") : "Marquer comme réalisée") + "</button>";
    html += '<div style="flex:1;min-width:180px;"><label class="field">Tempo atteint (BPM)</label>' +
      '<input type="number" id="tempoInput" min="30" max="220" value="' + (st.tempo || "") + '" placeholder="ex. 75"></div>';
    html += "</div></div>";

    if (s.objectif) html += '<div class="info-box ok"><div class="box-title">Objectif de la séance</div>' + esc(s.objectif) + "</div>";
    if (s.competence) html += "<p>" + chip("Compétence", "blue") + " " + esc(s.competence) + "</p>";
    if (s.explication) html += "<h2>Explication</h2><p>" + esc(s.explication).split("\n").join("<br>") + "</p>";
    if (s.position_mains) html += '<div class="info-box"><div class="box-title">Position des mains</div>' + esc(s.position_mains) + "</div>";

    if (s.echauffement && s.echauffement.length) {
      html += "<h2>Échauffement</h2><ul class='clean'>";
      s.echauffement.forEach(function (e) {
        html += "<li><strong>" + esc(e.nom) + "</strong> — " + esc(e.contenu) + " <em>(" + esc(e.duree || "") + ")</em></li>";
      });
      html += "</ul>";
    }

    if (s.exercices && s.exercices.length) {
      html += "<h2>Exercices</h2>";
      s.exercices.forEach(function (ex, i) { html += renderExercice(ex, i); });
    }

    if (s.paliers_seance && s.paliers_seance.length) {
      html += "<h2>Paliers de progression de la séance</h2>";
      html += '<div class="paliers">' + s.paliers_seance.map(function (p) { return chip(p + " BPM", "accent"); }).join("") + "</div>";
    }

    if (s.erreurs_frequentes && s.erreurs_frequentes.length) {
      html += "<h2>Erreurs fréquentes</h2>";
      s.erreurs_frequentes.forEach(function (e) {
        html += '<div class="erreur-item">⚠️ ' + esc(e.erreur) +
          '<div class="solution">✔ Solution : ' + esc(e.solution) + "</div></div>";
      });
    }

    if (s.criteres_reussite && s.criteres_reussite.length) {
      html += "<h2>Critères de réussite</h2><ul class='clean criteres'>";
      s.criteres_reussite.forEach(function (c) { html += "<li>" + esc(c) + "</li>"; });
      html += "</ul>";
    }

    if (s.application) html += "<h2>Application</h2><p>" + esc(s.application) + "</p>";

    if (s.variantes) {
      html += "<h2>Variantes</h2>";
      ["facile", "normale", "difficile"].forEach(function (k) {
        if (s.variantes[k]) {
          html += '<div class="variante ' + k + '"><span class="v-label">' + k + "</span> — " + esc(s.variantes[k]) + "</div>";
        }
      });
    }

    if (s.ressource && s.ressource.url) {
      var res = s.ressource;
      var resBody = "<a href='" + esc(res.url) + "' target='_blank' rel='noopener'>" + esc(res.titre) + "</a>" +
        (res.auteur ? " — " + esc(res.auteur) : "");
      if (res.type) resBody += " <span class='chip'>" + esc(RES_TYPE[res.type] || res.type) + "</span>";
      if (res.verifie) resBody += "<div class='res-verifie'>" + esc(res.verifie) + "</div>";
      if (res.type === "video" && res.video_id) {
        resBody += renderVideoEmbed(res.video_id, res.titre);
      }
      html += '<div class="info-box"><div class="box-title">Ressource externe (connexion requise, optionnel)</div>' + resBody + "</div>";
    }

    html += '<label class="field">Mes notes personnelles sur cette séance</label>' +
      '<textarea id="noteInput" placeholder="Ce qui a marché, ce qui bloque, tempo atteint, ressentis…">' + esc(st.note || "") + "</textarea>" +
      '<p><button class="btn btn-small" id="saveNote">💾 Enregistrer mes notes et mon tempo</button></p>';

    var prev = prevSeanceId(id), next = nextSeanceId(id);
    html += '<div class="prev-next">';
    html += prev ? '<a class="btn" href="#/seance/' + prev + '">← Séance précédente</a>' : "<span></span>";
    html += next ? '<a class="btn btn-primary" href="#/seance/' + next + '">Séance suivante →</a>' : "<span></span>";
    html += "</div>";

    return html;
  }

  function pad2(n) { return n < 10 ? "0" + n : "" + n; }

  function renderSemaine(n) {
    var w = weekByNum(n);
    if (!w) return "<p class='empty'>Semaine introuvable.</p>";
    var st = weekStats(w);
    var html = "";

    html += '<div class="breadcrumb"><a href="#/programme">Programme</a> › Semaine ' + pad2(w.semaine) + "</div>";
    html += "<h1>Semaine " + pad2(w.semaine) + " — " + esc(w.titre) + "</h1>";
    html += "<p class='subtitle'>" + esc(w.theme) + "</p>";
    html += "<p>";
    html += chip("Mois " + w.mois, "accent");
    (w.competences_semaine || []).forEach(function (c) { html += chip(c, "blue"); });
    html += "</p>";

    html += '<div class="progressbar"><div style="width:' + Math.round(st.done * 100 / st.total) + '%"></div></div>';
    html += "<p class='subtitle'>" + st.done + "/" + st.total + " séances réalisées</p>";

    if (w.objectifs_semaine && w.objectifs_semaine.length) {
      html += "<h2>Objectifs de la semaine</h2><ul class='clean criteres'>";
      w.objectifs_semaine.forEach(function (o) { html += "<li>" + esc(o) + "</li>"; });
      html += "</ul>";
    }

    if (w.morceau) {
      html += '<div class="card"><h3>🎵 ' + esc(w.morceau.nom) + "</h3>";
      html += "<p>" + chip("Catégorie " + w.morceau.categorie, "accent") + chip(w.morceau.type) +
        chip(w.morceau.confiance_tab, "blue") + "</p>";
      if (w.morceau.note) html += "<p>" + esc(w.morceau.note) + "</p></div>";
    }

    html += '<div class="enregistrement-box">🎙️ <strong>Enregistrement hebdomadaire :</strong> ' + esc(w.enregistrement_hebdo || "—") + "</div>";

    html += "<h2>Séances</h2>";
    w.seances.forEach(function (s) {
      var done = isSeanceDone(s.id);
      var isFac = s.id.indexOf("-F") === s.id.length - 2;
      html += '<div class="week-row">';
      html += '<span class="week-num">' + (done ? "✓" : "·") + "</span>";
      html += '<a href="#/seance/' + s.id + '"><strong>' + esc(s.id) + "</strong> — " + esc(s.titre) +
        (isFac ? " <em>(facultative)</em>" : "") + "</a>";
      html += chip(s.duree_min + " min");
      html += "</div>";
    });

    if (w.bilan) {
      html += '<h2>📋 ' + esc(w.bilan.titre) + "</h2>";
      html += "<p><a class='btn btn-primary' href='#/seance/" + w.seances[3].id + "'>Ouvrir la séance de bilan →</a></p>";
      (w.bilan.tests || []).forEach(function (t) {
        html += '<div class="bilan-test"><h4>' + esc(t.nom) + "</h4><p>" + esc(t.contenu) + "</p>" +
          "<p><strong>Critère :</strong> " + esc(t.critere) + "</p></div>";
      });
      if (w.bilan.comparaison) html += "<p><em>" + esc(w.bilan.comparaison) + "</em></p>";
    }

    html += '<label class="field">Bilan personnel de la semaine</label>' +
      '<textarea id="weekNote" placeholder="Points clés de la semaine, morceau qui progresse, ce que je retravaille…">' +
      esc((store.semaines[w.semaine] && store.semaines[w.semaine].note) || "") + "</textarea>" +
      '<p><button class="btn btn-small" id="saveWeekNote">💾 Enregistrer le bilan de la semaine</button></p>';

    var prev = w.semaine > 1 ? "#/semaine/" + (w.semaine - 1) : null;
    var next = w.semaine < 26 ? "#/semaine/" + (w.semaine + 1) : null;
    html += '<div class="prev-next">';
    html += prev ? "<a class='btn' href='" + prev + "'>← Semaine " + pad2(w.semaine - 1) + "</a>" : "<span></span>";
    html += next ? "<a class='btn btn-primary' href='" + next + "'>Semaine " + pad2(w.semaine + 1) + " →</a>" : "<span></span>";
    html += "</div>";
    return html;
  }

  /* ---------------- Pages ---------------- */

  function renderAccueil() {
    var g = globalStats();
    var html = '<div class="hero"><h1>Formation Basse — 6 mois</h1>' +
      "<p>Un parcours progressif de 26 semaines pour débutant : technique, rythme, oreille, théorie appliquée, " +
      "improvisation et composition. 4 séances obligatoires et 1 facultative par semaine, 40 à 60 minutes par séance.</p>" +
      '<p><a class="btn btn-primary" href="#/programme">Commencer le programme →</a></p></div>';

    html += '<div class="grid grid-3">';
    html += '<div class="stat"><div class="num">' + g.pct + " %</div><div class='label'>progression globale</div></div>";
    html += '<div class="stat"><div class="num">' + g.done + "/" + g.total + "</div><div class='label'>séances réalisées</div></div>";
    var weeksDone = 0;
    WEEKS.forEach(function (w) { if (weekStats(w).done === w.seances.length) weeksDone++; });
    html += '<div class="stat"><div class="num">' + weeksDone + "/26</div><div class='label'>semaines complètes</div></div>";
    html += "</div>";

    html += "<h2>Reprendre où j'en étais</h2>";
    var nextId = null;
    for (var i = 0; i < WEEKS.length && !nextId; i++) {
      for (var j = 0; j < WEEKS[i].seances.length; j++) {
        if (!isSeanceDone(WEEKS[i].seances[j].id)) { nextId = WEEKS[i].seances[j].id; break; }
      }
    }
    if (nextId) {
      var f = seanceById(nextId);
      html += '<p><a class="btn btn-primary" href="#/seance/' + nextId + '">▶ ' + esc(nextId) + " — " + esc(f.seance.titre) + "</a></p>";
    } else {
      html += "<p class='ok'>Toutes les séances sont réalisées. Bravo ! 🎉</p>";
    }

    html += "<h2>Comment utiliser ce site</h2><div class='card'><ul class='clean'>" +
      "<li>Ouvre <code>index.html</code> dans ton navigateur : le site fonctionne hors ligne.</li>" +
      "<li>Suis l'ordre des séances : 4 obligatoires + 1 facultative par semaine.</li>" +
      "<li>Clique « Marquer comme réalisée », note ton tempo et tes observations après chaque séance.</li>" +
      "<li>Enregistre-toi une fois par semaine (voir l'encadré de chaque semaine).</li>" +
      "<li>Exporte ta progression régulièrement (bouton ⬇ dans le menu) : la sauvegarde est locale au navigateur.</li>" +
      "</ul></div>";
    return html;
  }

  function renderProgramme() {
    var html = "<h1>Programme des 26 semaines</h1>";
    MONTHS.forEach(function (m) {
      html += '<div class="month-card" style="margin:14px 0"><h2>Mois ' + m.mois + " — " + esc(m.titre) + "</h2>";
      m.semaines.forEach(function (sw) {
        var w = weekByNum(sw.semaine);
        var st = weekStats(w);
        html += '<div class="week-row"><span class="week-num">' + (st.done === st.total ? "✓" : pad2(sw.semaine)) + "</span>" +
          '<a href="#/semaine/' + sw.semaine + '"><strong>S' + pad2(sw.semaine) + "</strong> — " + esc(sw.titre) + "</a>" +
          (sw.bilan ? chip("Bilan", "green") : "") + chip(st.done + "/" + st.total);
        html += "</div>";
      });
      html += "</div>";
    });
    return html;
  }

  function renderDashboard() {
    var html = "<h1>Tableau de bord</h1>";
    var g = globalStats();
    html += '<div class="grid grid-3" style="margin:14px 0">';
    html += '<div class="stat"><div class="num">' + g.pct + " %</div><div class='label'>séances réalisées</div></div>";
    var tempos = [], notes = 0;
    WEEKS.forEach(function (w) {
      w.seances.forEach(function (s) {
        var st = store.seances[s.id];
        if (st && st.tempo) tempos.push({ id: s.id, tempo: st.tempo });
        if (st && st.note && st.note.trim()) notes++;
      });
    });
    html += '<div class="stat"><div class="num">' + tempos.length + "</div><div class='label'>tempos enregistrés</div></div>";
    html += '<div class="stat"><div class="num">' + notes + "</div><div class='label'>séances annotées</div></div>";
    html += "</div>";

    html += "<h2>Progression par semaine</h2><div class='card'><table class='dash-table'>" +
      "<tr><th>Semaine</th><th>Thème</th><th>État</th><th>Tempo max</th></tr>";
    WEEKS.forEach(function (w) {
      var st = weekStats(w);
      var maxTempo = null;
      w.seances.forEach(function (s) {
        var ss = store.seances[s.id];
        if (ss && ss.tempo && (!maxTempo || ss.tempo > maxTempo)) maxTempo = ss.tempo;
      });
      var state = st.done === st.total ? "✓ complète" : (st.done > 0 ? st.done + "/" + st.total : "à faire");
      html += "<tr" + (st.done === st.total ? " class='done'" : "") + "><td><a href='#/semaine/" + w.semaine + "'>S" +
        pad2(w.semaine) + "</a></td><td>" + esc(w.titre) + "</td><td>" + esc(state) + "</td>" +
        "<td>" + (maxTempo ? "<div class='tempo-bar'><div style='width:" + Math.min(100, maxTempo / 1.6) + "%'></div></div> " + maxTempo + " BPM" : "—") + "</td></tr>";
    });
    html += "</table></div>";

    html += "<h2>Bilans mensuels</h2><div class='card'>";
    WEEKS.filter(function (w) { return w.bilan; }).forEach(function (w) {
      html += "<p>✅ <a href='#/semaine/" + w.semaine + "'>Semaine " + pad2(w.semaine) + " — " + esc(w.bilan.titre) + "</a></p>";
    });
    html += "</div>";

    html += "<h2>Sauvegarde de mes données</h2><div class='card'>" +
      "<p>Ta progression est enregistrée dans ce navigateur (localStorage). Exporte-la régulièrement pour la garder en sécurité ou la transferer.</p>" +
      "<p><button class='btn' id='exportBtn2'>⬇ Exporter ma progression (JSON)</button> " +
      "<button class='btn' id='importBtn2'>⬆ Importer une progression</button> " +
      "<button class='btn' id='resetBtn' style='color:var(--warn)'>🗑 Réinitialiser</button></p>" +
      "<input type='file' id='importFile2' accept='.json' hidden></div>";
    return html;
  }

  var RES_TYPE = { page: "page web", video: "vidéo", outil: "outil en ligne", exercice: "exercice", tablature: "tablature" };

  function renderVideoEmbed(videoId, titre) {
    var wrap = document.createElement("div");
    wrap.className = "video-embed";
    var btn = document.createElement("button");
    btn.className = "btn video-load";
    btn.type = "button";
    btn.textContent = "▶ Charger la vidéo ( connexion Internet requise )";
    btn.setAttribute("aria-label", "Charger la vidéo : " + (titre || "YouTube"));
    var host = document.createElement("div");
    btn.addEventListener("click", function () {
      var iframe = document.createElement("iframe");
      iframe.width = "560"; iframe.height = "315"; iframe.loading = "lazy";
      iframe.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(videoId);
      iframe.title = titre || "Vidéo YouTube";
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
      iframe.allowFullscreen = true;
      host.innerHTML = "";
      host.appendChild(iframe);
      wrap.classList.add("loaded");
    });
    wrap.appendChild(btn); wrap.appendChild(host);
    return wrap.outerHTML;
  }

  function renderRessources() {
    var html = "<h1>Bibliothèque de ressources</h1>" +
      "<p class='subtitle'>Ressources externes référencées dans les séances. Connexion Internet requise pour les consulter — jamais obligatoires pour suivre la formation.</p>";
    var byAuthor = {};
    FORMATION.ressources.forEach(function (r) {
      var a = r.auteur || "Autre";
      if (!byAuthor[a]) byAuthor[a] = [];
      byAuthor[a].push(r);
    });
    Object.keys(byAuthor).sort().forEach(function (a) {
      html += '<div class="card"><h3>' + esc(a) + "</h3>";
      byAuthor[a].forEach(function (r) {
        html += "<p><a href='" + esc(r.url) + "' target='_blank' rel='noopener'>" + esc(r.titre) + "</a>" +
          " <span class='chip'>" + esc(RES_TYPE[r.type] || r.type || "") + "</span>" +
          " <span class='chip'>semaines " + r.semaines.join(", ") + "</span>";
        if (r.verifie) html += "<div class='res-verifie'>" + esc(r.verifie) + "</div>";
        html += "</p>";
      });
      html += "</div>";
    });
    return html;
  }

  function renderReference() {
    var html = "<h1>Le manche de la basse (E-A-D-G)</h1>" +
      "<p class='subtitle'>Repères des notes, frettes 0 à 12. Survole ou repère les cases : 3, 5, 7, 9, 12 (points de repère).</p>";
    html += '<div class="card"><div class="fretboard-wrap">' + fretboardSVG({ maxFret: 12 }) + "</div></div>";

    var strings = ["E", "A", "D", "G"];
    html += "<h2>Notes par corde</h2><div class='card'><table class='dash-table'><tr><th>Corde</th>";
    for (var f = 0; f <= 12; f++) html += "<th>" + f + "</th>";
    html += "</tr>";
    strings.forEach(function (sn) {
      html += "<tr><td><strong>" + sn + "</strong></td>";
      for (var fr = 0; fr <= 12; fr++) html += "<td>" + noteName(sn, fr) + "</td>";
      html += "</tr>";
    });
    html += "</table></div>";

    html += "<div class='card'><h3>Rappels essentiels</h3><ul class='clean'>" +
      "<li>Accordage : E (la plus grave) — A — D — G (la plus aiguë). La 4e corde écrite en haut des tablatures est G.</li>" +
      "<li>Chaque frette = 1 demi-ton. Case 12 = la même note qu'à vide, une octave plus haut.</li>" +
      "<li>Repères : case 5 = unisson de la corde suivante (à vide) ; case 7 = unisson de la corde précédente.</li>" +
      "<li>Les tablatures du site se lisent de haut en bas : G, D, A, E.</li></ul></div>";
    return html;
  }

  /* ---------------- Navigation latérale ---------------- */

  function renderSidebar() {
    var nav = $("#sidebarNav");
    var html = "";
    MONTHS.forEach(function (m) {
      html += "<h3>Mois " + m.mois + "</h3>";
      m.semaines.forEach(function (sw) {
        var w = weekByNum(sw.semaine);
        var st = weekStats(w);
        var allDone = st.done === st.total;
        html += "<a href='#/semaine/" + sw.semaine + "' data-week='" + sw.semaine + "'>" +
          "<span class='week-label'>S" + pad2(sw.semaine) + " — " + esc(sw.titre) + "</span>" +
          (allDone ? "<span class='done-dot'>●</span>" : "") + "</a>";
        if (sw.bilan) {
          html += "<a href='#/semaine/" + sw.semaine + "' style='font-size:12px;padding-left:22px;color:var(--green)'>📋 Bilan mensuel</a>";
        }
      });
    });
    nav.innerHTML = html;
  }

  function setActiveNav(route) {
    $all(".topnav a").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-nav") === route);
    });
    $all("#sidebarNav a").forEach(function (a) { a.classList.remove("active"); });
  }

  /* ---------------- Export / import ---------------- */

  function exportData() {
    var payload = {
      application: "formation-basse",
      version: 1,
      exporte_le: new Date().toISOString(),
      progression: store,
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var d = new Date();
    a.href = url;
    a.download = "progression-basse-" + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("Progression exportée ✔");
  }

  function importData(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var payload = JSON.parse(reader.result);
        var prog = payload.progression || payload;
        if (!prog.seances) throw new Error("format inattendu");
        store = prog;
        if (!store.semaines) store.semaines = {};
        if (!store.bilans) store.bilans = {};
        save();
        renderSidebar();
        updateTopbar();
        route();
        toast("Progression importée ✔");
      } catch (e) {
        toast("Import impossible : " + e.message);
      }
    };
    reader.readAsText(file);
  }

  function wireExportImport(exportBtn, importBtn, fileInput) {
    var eb = $(exportBtn), ib = $(importBtn), fi = $(fileInput);
    if (eb) eb.addEventListener("click", exportData);
    if (ib) ib.addEventListener("click", function () { fi.click(); });
    if (fi) fi.addEventListener("change", function () {
      if (fi.files && fi.files[0]) importData(fi.files[0]);
      fi.value = "";
    });
  }

  /* ---------------- Routeur ---------------- */

  function route() {
    var hash = location.hash || "#/";
    var main = $("#main");
    var html = "";
    var m;

    if (hash === "#/" || hash === "#" || hash === "") {
      html = renderAccueil(); setActiveNav("accueil");
    } else if (hash === "#/programme") {
      html = renderProgramme(); setActiveNav("programme");
    } else if (hash === "#/tableau-de-bord") {
      html = renderDashboard(); setActiveNav("tableau-de-bord");
    } else if (hash === "#/ressources") {
      html = renderRessources(); setActiveNav("ressources");
    } else if (hash === "#/reference") {
      html = renderReference(); setActiveNav("reference");
    } else if ((m = hash.match(/^#\/semaine\/(\d+)$/))) {
      html = renderSemaine(parseInt(m[1], 10)); setActiveNav("");
    } else if ((m = hash.match(/^#\/seance\/([A-Z0-9-]+)$/i))) {
      html = renderSeance(m[1]); setActiveNav("");
    } else {
      html = "<p class='empty'>Page introuvable. <a href='#/'>Retour à l'accueil</a></p>";
    }

    main.innerHTML = html;
    main.scrollTop = 0;
    window.scrollTo(0, 0);
    wireSeanceEvents();
    wireSemaineEvents();
    wireExportImport("#exportBtn2", "#importBtn2", "#importFile2");
  }

  function wireSeanceEvents() {
    var idMatch = location.hash.match(/^#\/seance\/([A-Z0-9-]+)$/i);
    if (!idMatch) return;
    var id = idMatch[1];
    var st = seanceState(id);
    var btn = $("#toggleDone");
    if (btn) btn.addEventListener("click", function () {
      st.done = !st.done;
      st.date = st.done ? new Date().toISOString().slice(0, 10) : null;
      save();
      updateTopbar();
      renderSidebar();
      route();
      toast(st.done ? "Séance marquée réalisée ✔" : "Séance décochée");
    });
    var saveBtn = $("#saveNote");
    if (saveBtn) saveBtn.addEventListener("click", function () {
      st.note = $("#noteInput").value;
      var tempo = $("#tempoInput").value;
      st.tempo = tempo ? parseInt(tempo, 10) : null;
      save();
      updateTopbar();
      toast("Notes et tempo enregistrés ✔");
    });
  }

  function wireSemaineEvents() {
    var idMatch = location.hash.match(/^#\/semaine\/(\d+)$/);
    if (!idMatch) return;
    var n = parseInt(idMatch[1], 10);
    var btn = $("#saveWeekNote");
    if (btn) btn.addEventListener("click", function () {
      if (!store.semaines[n]) store.semaines[n] = {};
      store.semaines[n].note = $("#weekNote").value;
      save();
      toast("Bilan de la semaine enregistré ✔");
    });
  }

  /* ---------------- Initialisation ---------------- */

  function init() {
    renderSidebar();
    updateTopbar();
    wireExportImport("#exportBtn", "#importBtn", "#importFile");

    $("#menuBtn").addEventListener("click", function () {
      $("#sidebar").classList.toggle("open");
      $("#sidebarBackdrop").classList.toggle("show");
    });
    $("#sidebarBackdrop").addEventListener("click", function () {
      $("#sidebar").classList.remove("open");
      $("#sidebarBackdrop").classList.remove("show");
    });

    window.addEventListener("hashchange", function () {
      $("#sidebar").classList.remove("open");
      $("#sidebarBackdrop").classList.remove("show");
      route();
    });

    route();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
