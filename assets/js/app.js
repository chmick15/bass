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

  function renderTab(tab, bpm) {
    if (!tab) return "";
    var tabId = "tab-" + (tabSeq++);
    var parsed = parseTab(tab);
    TAB_CACHE[tabId] = { parsed: parsed, bpm: bpm || 60 };
    var lines = tab.split("\n");
    var html = '<div class="tab-playable" data-tabwrap="' + tabId + '">';
    html += '<div class="tab-progress"><div class="tab-progress-fill"></div></div>';
    html += '<div class="tab-block">';
    var blockIdx = 0, blockSeen = false;
    lines.forEach(function (line) {
      var m = line.match(/^\s*([GDAE])\|(.*)$/);
      if (m) {
        blockSeen = true;
        html += '<span class="' + STRING_CLASS[m[1]] + '">' + esc(m[1]) + "|</span>";
        var body = m[2];
        for (var i = 0; i < body.length; i++) {
          if (body[i] >= "0" && body[i] <= "9") {
            var fret = body[i];
            if (body[i] === "1" && body[i + 1] >= "0" && body[i + 1] <= "9") {
              fret += body[i + 1]; i++;
            }
            var midi = OPEN_MIDI[m[1]] + parseInt(fret, 10);
            html += '<span class="tab-note" data-midi="' + midi + '" data-col="' + i + '" data-block="' + blockIdx + '" title="' + esc(m[1]) + fret + '">' + fret + "</span>";
          } else {
            html += esc(body[i]);
          }
        }
        html += "\n";
      } else if (line.trim()) {
        if (blockSeen && !/^\s+[1-4]/.test(line)) blockIdx++;
        html += esc(line) + "\n";
      }
    });
    html += "</div></div>";
    html += '<div class="tab-tools">' +
      '<button type="button" class="btn btn-small btn-primary tab-play" data-tab="' + tabId + '">▶ Écouter</button>' +
      '<span class="tab-rates">' + [0.5, 0.75, 1].map(function (r) {
        return '<button type="button" class="chip tab-rate" data-tab="' + tabId + '" data-rate="' + r + '" title="Vitesse de lecture">' + (r === 1 ? "1×" : String(r).replace(".", ",") + "×") + "</button>";
      }).join("") + "</span>" +
      '<button type="button" class="chip tab-loop" data-tab="' + tabId + '" title="Répéter la tablature en boucle">🔁 Boucle</button>' +
      '<span class="res-verifie">Lecture hors ligne à ' + (bpm || 60) + " BPM — la note jouée est surlignée</span></div>";
    html += '<details class="strudel-mini"><summary>🎧 Accompagnement Strudel (en ligne, optionnel)</summary>' +
      '<pre class="strudel-code">' + esc(strudelCodeFromTab(parsed, bpm || 60)) + "</pre>" +
      '<p><button type="button" class="btn btn-small strudel-copy">📋 Copier le motif</button> ' +
      "<a class='btn btn-small' href='https://strudel.cc/' target='_blank' rel='noopener'>Ouvrir strudel.cc ↗</a></p></details>";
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
          svg += '<text class="fret-note" data-midi="' + (OPEN_MIDI[sn] + fr) +
            '" x="' + cx + '" y="' + (y + 4) + '" text-anchor="middle" font-size="10">' + name + "</text>";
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

  function renderExercice(ex, idx, sid) {
    var html = '<div class="exercice">';
    html += "<h4>" + esc(ex.nom || ("Exercice " + (idx + 1))) + "</h4>";
    if (ex.description) html += "<p>" + esc(ex.description) + "</p>";
    var tabBpm = ex.tempo_depart || (ex.paliers && ex.paliers[0]) || 60;
    if (ex.tablature && ex.tablature !== "libre" && /[GDAE]\|/.test(ex.tablature)) {
      html += renderTab(ex.tablature, tabBpm);
    } else if (ex.tablature) {
      html += '<div class="info-box"><div class="box-title">Tablature</div>' + esc(ex.tablature) + "</div>";
    }
    if (ex.diagramme) {
      html += '<div class="info-box"><div class="box-title">Diagramme / repères</div>' + esc(ex.diagramme) + "</div>";
    }
    var meta = [];
    if (ex.tempo_depart) meta.push("Tempo de départ : <strong>" + esc(ex.tempo_depart) + " BPM</strong>");
    if (ex.paliers && ex.paliers.length) {
      meta.push("Paliers : " + ex.paliers.map(function (p) {
        return '<button type="button" class="chip accent bpm-play" data-bpm="' + p +
          '" title="Lancer le métronome à ' + p + ' BPM">▶ ' + p + " BPM</button>";
      }).join(""));
    }
    if (ex.repetitions) meta.push("Répétitions : <strong>" + esc(ex.repetitions) + "</strong>");
    if (meta.length) html += '<div class="paliers-meta"><p>' + meta.join(" &nbsp;·&nbsp; ") + "</p></div>";
    if (ex.critere_reussite) {
      html += '<div class="critere"><strong>✔ Critère de réussite :</strong> ' + esc(ex.critere_reussite) + "</div>";
    }
    html += metroHTML();
    var exRecTag = sid + "::ex" + idx;
    var wantsRec = (ex.paliers && ex.paliers.length) ||
      /bpm|tempo|vitesse|rapide|régular/i.test(ex.critere_reussite || "");
    if (wantsRec) {
      html += renderRecorderBox(exRecTag, "Enregistrer ma prise de cet exercice", null);
    }
    html += "</div>";
    return html;
  }

  function morceauKeyword(atelier) {
    return (atelier.titre || "").toLowerCase().replace(/[^a-z0-9' ]/g, " ").trim();
  }

  function seanceMentionneMorceau(s, w) {
    if (!w.morceau || !w.morceau.ateliers) return false;
    var blob = JSON.stringify(s).toLowerCase();
    return w.morceau.ateliers.some(function (a) {
      var kw = morceauKeyword(a).split(/\s+/).filter(function (t) { return t.length > 3; });
      return kw.some(function (t) { return blob.indexOf(t) >= 0; });
    });
  }

  function atelierMorceauHTML(w, compact) {
    if (!w.morceau || !w.morceau.ateliers || !w.morceau.ateliers.length) return "";
    var html = "";
    w.morceau.ateliers.forEach(function (a) {
      html += '<div class="atelier">';
      html += "<h4>🎧 " + esc(a.titre) + " — atelier <span class='chip accent'>" + a.bpm + " BPM</span></h4>";
      html += '<p class="small">Analyse de la piste basse Songsterr (' + esc(a.source) + "). " +
        (a.repetitions ? "Riff principal répété " + a.repetitions + " fois dans le morceau. " : "") + "</p>";
      if (a.analyse_rythme) html += '<p><strong>Rythme analysé :</strong> ' + esc(a.analyse_rythme) + "</p>";
      if (a.analyse_notes) html += '<p><strong>Notes analysées :</strong> ' + esc(a.analyse_notes) + "</p>";
      if (a.techniques && a.techniques.length) html += '<p class="small"><strong>Techniques détectées :</strong> ' + esc(a.techniques.join(", ")) + "</p>";
      var hi = {};
      (a.notes_cases || []).forEach(function (n, i) {
        hi[n.corde + n.case] = i === 0 ? "#b05c2a" : "#2f6f9f";
      });
      html += '<div class="fretboard-wrap">' + fretboardSVG({ maxFret: 12, highlights: hi }) + "</div>";
      html += '<p class="small">Sur le manche : tonique du riff en orange, autres notes du riff en bleu (corde × case).</p>';
      if (a.exercices && a.exercices.length) {
        html += "<p><strong>Exercices théoriques sur le morceau :</strong></p><ul>";
        a.exercices.forEach(function (e) { html += "<li>" + esc(e) + "</li>"; });
        html += "</ul>";
      }
      if (a.plan && a.plan.length) {
        html += "<p><strong>Plan de travail sur Songsterr :</strong></p><ol>";
        a.plan.forEach(function (p) { html += "<li>" + esc(p) + "</li>"; });
        html += "</ol>";
      }
      if (a.url) html += '<p><a class="btn btn-small" href="' + esc(a.url) + '" target="_blank" rel="noopener">🎸 Pratiquer ' + esc(a.titre) + " sur Songsterr ↗</a></p>";
      html += "</div>";
    });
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
    if (seanceMentionneMorceau(s, w)) {
      var boxHtml = '<div class="atelier-box">🎧 <strong>Atelier morceau de la semaine :</strong> ';
      boxHtml += w.morceau.ateliers.map(function (a) {
        return esc(a.titre) + " (" + a.bpm + " BPM)";
      }).join(" · ");
      if (w.morceau.ateliers.length === 1 && w.morceau.ateliers[0].url) {
        boxHtml += ' — <a href="' + esc(w.morceau.ateliers[0].url) + '" target="_blank" rel="noopener">tablature Songsterr ↗</a>';
      } else {
        w.morceau.ateliers.forEach(function (a) {
          if (a.url) boxHtml += ' — <a href="' + esc(a.url) + '" target="_blank" rel="noopener">' + esc(a.titre) + " ↗</a>";
        });
      }
      boxHtml += ' · <a href="#/semaine/' + w.semaine + '">voir l\'atelier complet (riff, rythme, notes, plan)</a></div>';
      html += boxHtml;
    }
    html += '<div class="seance-complete-box">';
    html += '<button class="btn ' + (st.done ? "done" : "btn-primary") + '" id="toggleDone">' +
      (st.done ? "✓ Séance réalisée le " + esc(st.date || "?") : "Marquer comme réalisée") + "</button>";
    html += '<div style="flex:1;min-width:180px;"><label class="field">Tempo atteint (BPM)</label>' +
      '<input type="number" id="tempoInput" min="30" max="220" value="' + (st.tempo || "") + '" placeholder="ex. 75"></div>';
    html += "</div></div>";

    html += '<details class="accordeur-mini"><summary>🎸 Accorder ma basse</summary>' +
      "<p class='res-verifie'>Jouez chaque corde à vide et comparez avec le son de référence. " +
      "Accordeur chromatique au micro sur la page <a href='#/reference'>Manche</a>.</p>" +
      '<div class="ref-notes">' +
      ["E", "A", "D", "G"].map(function (sn) {
        return '<button type="button" class="btn btn-small ref-note" data-string="' + sn + '">Corde ' + sn + " (à vide)</button>";
      }).join("") +
      "</div></details>";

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
      s.exercices.forEach(function (ex, i) { html += renderExercice(ex, i, id); });
    }

    if (s.paliers_seance && s.paliers_seance.length) {
      html += "<h2>Paliers de progression de la séance</h2>";
      html += '<div class="paliers">' + s.paliers_seance.map(function (p) {
        return '<button type="button" class="chip accent bpm-play" data-bpm="' + p +
          '" title="Lancer le métronome à ' + p + ' BPM">▶ ' + p + " BPM</button>";
      }).join("") + "</div>";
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

    html += renderRecorderBox(id, "Enregistreur de la séance", "Comparez vos prises d'une semaine à l'autre pour mesurer vos progrès.");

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
      if (w.morceau.ateliers && w.morceau.ateliers.length) {
        html += atelierMorceauHTML(w);
      }
      if (w.morceau.songsterr && w.morceau.songsterr.length) {
        html += '<p>🎸 <strong>Tablature interactive avec lecture rythmée (Songsterr, vérifiée) :</strong></p><ul>';
        w.morceau.songsterr.forEach(function (st) {
          html += '<li><a href="' + esc(st.url) + '" target="_blank" rel="noopener">' + esc(st.nom) + "</a></li>";
        });
        html += "</ul><p class=\"small\">Sur Songsterr, la piste basse est mise en évidence : lecture à tempo réel, tempo ajustable, boucle sur la section travaillée.</p>";
      }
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
    var t = titre || "YouTube";
    return '<div class="video-embed">' +
      '<button type="button" class="video-thumb" data-video="' + esc(videoId) + '" data-title="' + esc(t) + '"' +
      ' aria-label="Charger la vidéo : ' + esc(t) + '">' +
      '<img alt="Aperçu de la vidéo : ' + esc(t) + '" loading="lazy" onerror="this.classList.add(\'missing\')"' +
      ' src="https://i.ytimg.com/vi/' + esc(videoId) + '/hqdefault.jpg">' +
      '<span class="video-play">▶</span>' +
      '<span class="video-thumb-label">Aperçu chargé en ligne — cliquer pour lire la vidéo (youtube-nocookie, aucune requête hors ligne)</span>' +
      "</button>" +
      '<div class="video-host"></div></div>';
  }

  function wireVideoEmbeds(root) {
    $all(".video-thumb", root).forEach(function (b) {
      b.addEventListener("click", function () {
        var host = b.parentElement.querySelector(".video-host");
        if (!host || host.querySelector("iframe")) return;
        var iframe = document.createElement("iframe");
        iframe.width = "560"; iframe.height = "315"; iframe.loading = "lazy";
        iframe.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(b.getAttribute("data-video"));
        iframe.title = b.getAttribute("data-title") || "Vidéo YouTube";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
        iframe.allowFullscreen = true;
        host.appendChild(iframe);
        b.classList.add("loaded");
      });
    });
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
      "<p class='subtitle'>Repères des notes, frettes 0 à 12. Cliquez sur n'importe quelle note du manche pour l'écouter.</p>";
    html += '<div class="card"><div class="fretboard-wrap">' + fretboardSVG({ maxFret: 12 }) + "</div>" +
      "<p class='res-verifie'>Cliquez sur une note pour l'entendre (fonctionne hors ligne).</p></div>";

    html += '<div class="card" id="tunerCard"><h3>🎸 Accordeur chromatique (micro)</h3>' +
      "<p>Jouez une corde à vide : l'accordeur détecte la note et vous dit si vous êtes trop bas ou trop haut. Fonctionne hors ligne, une fois le micro autorisé.</p>" +
      '<div class="tuner-display">' +
      '<div class="tuner-readout"><span id="tunerNote">—</span><span id="tunerCents"></span></div>' +
      '<div class="tuner-bar"><div id="tunerNeedle"></div><span class="tuner-center"></span></div>' +
      '<div id="tunerTarget" class="res-verifie"></div>' +
      "</div>" +
      '<p><button type="button" class="btn btn-primary" id="tunerStart">🎤 Activer le micro</button></p>' +
      "<p class='res-verifie'>Astuce : accordez d'abord la corde A (référence la plus fiable), puis les autres par harmoniques ou avec les sons de référence ci-dessous.</p></div>";

    html += '<div class="card"><h3>Sons de référence (E-A-D-G)</h3>' +
      '<div class="ref-notes">' +
      ["E", "A", "D", "G"].map(function (sn) {
        return '<button type="button" class="btn ref-note" data-string="' + sn + '">Corde ' + sn + " — " + midiName(OPEN_MIDI[sn]) + "</button>";
      }).join("") +
      "</div></div>";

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

  /* ---------------- Moteur audio (Web Audio, hors ligne) ---------------- */

  var OPEN_FREQ = { E: 41.203, A: 55.0, D: 73.416, G: 97.999 };
  var OPEN_MIDI = { E: 28, A: 33, D: 38, G: 43 }; // E1, A1, D2, G2

  var audio = {
    ctx: null,
    _bus: null,
    ensure: function () {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error("Web Audio non disponible dans ce navigateur");
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === "suspended") this.ctx.resume();
      return this.ctx;
    },
    /* Chaîne maître : compression douce + gain, un seul bus pour tout le site */
    bus: function () {
      if (this._bus) return this._bus;
      var ctx = this.ensure();
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 14;
      comp.ratio.value = 3;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;
      var g = ctx.createGain();
      g.gain.value = 0.9;
      comp.connect(g);
      g.connect(ctx.destination);
      this._bus = comp;
      return comp;
    },
    freqFromMidi: function (midi) { return 440 * Math.pow(2, (midi - 69) / 12); },
    /* Note de basse au doigt : saw (mordant) + sine (corps) + bruit d'attaque,
       filtre passe-bas avec enveloppe descendante, release proportionnel. */
    pluck: function (freq, when, dur, vol, opts) {
      opts = opts || {};
      var ctx = this.ensure();
      var dest = (playSession && playSession.master) || this.bus();
      var ghost = !!opts.ghost;
      var staccato = !!opts.staccato;
      var v = (vol || 0.34) * (ghost ? 0.3 : 1);
      var effDur = staccato ? Math.max(dur * 0.45, 0.09) : dur;

      var g = ctx.createGain();
      var f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.Q.value = ghost ? 2.5 : 0.9;
      var fHi = Math.min(Math.max(freq * (ghost ? 4 : 9), 500), 3800);
      var fLow = Math.min(Math.max(freq * 2.2, 180), 1200);
      f.frequency.setValueAtTime(fHi, when);
      f.frequency.exponentialRampToValueAtTime(fLow, when + Math.max(effDur * 0.85, 0.12));

      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(v, when + (ghost ? 0.004 : 0.009));
      g.gain.setTargetAtTime(v * 0.6, when + 0.03, 0.12);
      g.gain.setTargetAtTime(0.0001, when + Math.max(effDur * 0.9, 0.05), 0.05);

      var oscs = [];
      var saw = ctx.createOscillator();
      saw.type = "sawtooth";
      saw.frequency.value = freq;
      var sawG = ctx.createGain(); sawG.gain.value = 0.55;
      saw.connect(sawG); sawG.connect(f);
      oscs.push(saw);

      var sine = ctx.createOscillator();
      sine.type = "sine";
      sine.frequency.value = freq;
      var sineG = ctx.createGain(); sineG.gain.value = 0.85;
      sine.connect(sineG); sineG.connect(f);
      oscs.push(sine);

      if (!ghost) {
        var tri = ctx.createOscillator();
        tri.type = "triangle";
        tri.frequency.value = freq * 2;
        var triG = ctx.createGain(); triG.gain.value = 0.18;
        tri.connect(triG); triG.connect(f);
        oscs.push(tri);

        var n = ctx.createBufferSource();
        var buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.03), ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        n.buffer = buf;
        var nf = ctx.createBiquadFilter();
        nf.type = "bandpass";
        nf.frequency.value = Math.min(freq * 14, 2600);
        nf.Q.value = 1.2;
        var ng = ctx.createGain(); ng.gain.value = 0.12;
        n.connect(nf); nf.connect(ng); ng.connect(g);
        n.start(when);
        if (playSession) playSession.sources.push(n);
      }

      f.connect(g);
      g.connect(dest);
      oscs.forEach(function (o) { o.start(when); o.stop(when + effDur + 0.35); });
      if (playSession) {
        playSession.sources.push(saw, sine);
        if (tri) playSession.sources.push(tri);
      }
    },
    note: function (midi, when, dur, vol, opts) {
      this.pluck(this.freqFromMidi(midi), when, dur || 0.5, vol, opts);
    },
    openString: function (sn) {
      var when = this.ensure().currentTime + 0.05;
      this.pluck(OPEN_FREQ[sn], when, 2.2, 0.4);
      return OPEN_MIDI[sn];
    }
  };


  /* ---------------- Lecture des tablatures (hors ligne) ---------------- */

  var TAB_CACHE = {}, tabSeq = 0;
  var tabViz = {};
  var playSession = null;

  function midiName(midi) {
    return NOTES_SHARP[midi % 12] + (Math.floor(midi / 12) - 1);
  }

  /* Découpe la tablature en blocs (groupes de lignes de cordes + décompte),
     puis convertit chaque attaque en temps (en temps musicaux, 1 = noire). */
  function parseTab(tab) {
    var lines = tab.split("\n");
    var blocks = [], cur = null;
    lines.forEach(function (line) {
      var m = line.match(/^\s*([GDAE])\|(.*)$/);
      if (m) {
        if (!cur) cur = { bodies: [], count: null };
        cur.bodies.push({ str: m[1], body: m[2] });
        return;
      }
      if (cur && !cur.count && /^\s+[1-4]/.test(line)) { cur.count = line; return; }
      if (cur && line.trim()) { blocks.push(cur); cur = null; }
    });
    if (cur) blocks.push(cur);

    var out = { events: [], ppb: 4 };
    var offset = 0;
    blocks.forEach(function (b, bi) {
      var r = parseBlock(b, bi, offset);
      if (!r) return;
      Array.prototype.push.apply(out.events, r.events);
      offset = Math.ceil((r.endBeat + 0.01) / 4) * 4;
    });
    return out;
  }

  /* Temps d'un bloc : les marqueurs du décompte reçoivent leur temps en beats
     (chiffre d → case d du décompte, « & » = croche suivante, « e »/« a » =
     doubles croches, « (2) » = tenue, décomptes au-delà de 4 = sous-division
     régulière). Chaque note rejoint d'abord le marqueur le plus proche dans
     l'espace global ; si le décompte ne couvre pas sa mesure (tabs « ×N »),
     le motif de la mesure 1 est recyclé mesure par mesure. */
  function parseBlock(block, blockIdx, offset) {
    var bodies = block.bodies;
    var count = block.count || "";
    var first = bodies[0].body;
    var barcols = first.indexOf("|") >= 0 ? first.indexOf("|") : first.length;
    var barStep = barcols + 1;

    var toks = [];
    var re = /\(([^)]*)\)|([1-9])|(&)|(et)|(e)|(a)|(\|)|[\u00d7x]/g, m;
    while ((m = re.exec(count))) {
      if (m[1] !== undefined) {
        if (/^[1-9]$/.test(m[1].trim())) toks.push({ col: m.index, kind: "digit", d: parseInt(m[1], 10) });
        else break;
      } else if (m[2] !== undefined) toks.push({ col: m.index, kind: "digit", d: parseInt(m[2], 10) });
      else if (m[3] !== undefined) toks.push({ col: m.index, kind: "amp" });
      else if (m[4] !== undefined) toks.push({ col: m.index, kind: "amp" });
      else if (m[5] !== undefined) toks.push({ col: m.index, kind: "e" });
      else if (m[6] !== undefined) toks.push({ col: m.index, kind: "a" });
      else if (m[7] !== undefined) toks.push({ col: m.index, kind: "pipe", time: null });
      else break;
    }

    var segs = [[]];
    toks.forEach(function (t) {
      if (t.kind === "pipe") { if (segs[segs.length - 1].length) segs.push([]); }
      else segs[segs.length - 1].push(t);
    });
    segs = segs.filter(function (s) { return s.length; });
    segs.forEach(function (seg, si) {
      var maxD = 0;
      seg.forEach(function (t) { if (t.kind === "digit" && t.d > maxD) maxD = t.d; });
      var slot = maxD > 4 ? 4 / maxD : 1;
      var barOff = 0, lastD = 0, lastT = 0, sawOne = false;
      seg.forEach(function (t) {
        if (t.kind === "digit") {
          if (t.d === 1 && sawOne) barOff += 4;
          if (t.d === 1) sawOne = true;
          lastD = t.d;
          lastT = barOff + (t.d - 1) * slot;
          t.time = lastT;
        } else if (t.kind === "amp") {
          t.time = lastD ? lastT + slot / 2 : null;
        } else if (t.kind === "e") {
          t.time = lastD ? lastT + slot / 4 : null;
        } else {
          t.time = lastD ? lastT + (3 * slot) / 4 : null;
        }
      });
      seg.forEach(function (t) { if (t.time !== null) t.time += si * 4; });
    });

    var byCol = {};
    bodies.forEach(function (b) {
      for (var i = 0; i < b.body.length; i++) {
        if (b.body[i] >= "0" && b.body[i] <= "9") {
          var fretStr = b.body[i];
          var colStart = i;
          if (b.body[i] === "1" && b.body[i + 1] >= "0" && b.body[i + 1] <= "9") {
            fretStr += b.body[i + 1]; i++;
          }
          var midi = OPEN_MIDI[b.str] + parseInt(fretStr, 10);
          if (!byCol[colStart]) byCol[colStart] = [];
          byCol[colStart].push(midi);
        }
      }
    });
    var cols = Object.keys(byCol).map(Number).sort(function (a, b) { return a - b; });
    if (!cols.length) return null;

    /* Motif de la mesure 1 : du premier « 1 » au suivant (pour le recyclage) */
    var firstOne = -1, nextOne = -1;
    toks.forEach(function (t, i) {
      if (t.kind !== "digit" || t.d !== 1) return;
      if (firstOne < 0) firstOne = i; else if (nextOne < 0) nextOne = i;
    });
    var patToks = toks.slice(firstOne >= 0 ? firstOne : 0, nextOne >= 0 ? nextOne : toks.length)
      .filter(function (t) { return t.kind !== "pipe" && t.time !== null; });
    var patStart = patToks.length ? patToks[0].col : 0;

    /* Décalage global décompte↔notes : on teste chaque décalage, on garde
       celui qui aligne le plus de notes exactement, puis qui produit le
       rythme le plus varié (évite les temps dupliqués), puis le plus proche. */
    function mapTimes(off) {
      return cols.map(function (c) {
        var target = c + off;
        var time = null, bestD = 2, bestCol = -99;
        toks.forEach(function (t) {
          if (t.kind === "pipe" || t.time === null) return;
          var d = Math.abs(t.col - target);
          if (d < bestD || (d === bestD && time !== null &&
              ((off > 0 && t.col > bestCol) || (off < 0 && t.col < bestCol)))) {
            bestD = d; time = t.time; bestCol = t.col;
          }
        });
        var bar = Math.floor(c / barStep);
        if (time === null) {
          var local = c - bar * barStep;
          var v = local + off - patStart;
          var pbest = 2, pCol = -99;
          patToks.forEach(function (t) {
            var d = Math.abs(t.col - patStart - v);
            if (d < pbest || (d === pbest && time !== null &&
                ((off > 0 && t.col > pCol) || (off < 0 && t.col < pCol)))) {
              pbest = d; time = t.time; pCol = t.col;
            }
          });
          if (time === null) time = (local / barcols) * 4;
          time += bar * 4;
        }
        return time;
      });
    }
    var offset1 = 0, bestTimes = null, bestKey = null;
    for (var o = -3; o <= 3; o++) {
      var exact = cols.filter(function (c) {
        return toks.some(function (t) { return t.kind !== "pipe" && t.time !== null && t.col === c + o; });
      }).length;
      var times = mapTimes(o);
      var distinct = {};
      times.forEach(function (t) { if (t !== null && isFinite(t)) distinct[t] = true; });
      var key = ((exact * 100 + Object.keys(distinct).length) * 10 + (3 - Math.abs(o))) * 10 + (3 - o);
      if (bestKey === null || key > bestKey) {
        bestKey = key; offset1 = o; bestTimes = times;
      }
    }

    var events = cols.map(function (c, i) {
      return { col: c, midis: byCol[c], time: bestTimes[i] + offset, dur: 1, block: blockIdx };
    });
    for (var i = 0; i < events.length - 1; i++) {
      events[i].dur = Math.min(Math.max(events[i + 1].time - events[i].time, 0.25), 4);
    }
    events[events.length - 1].dur = Math.min(Math.max(events[events.length - 1].dur, 1), 4);
    var endBeat = events[events.length - 1].time + events[events.length - 1].dur;
    return { events: events, endBeat: endBeat };
  }

  function playTab(tabId, opts) {
    opts = opts || {};
    var c = TAB_CACHE[tabId];
    if (!c || !c.parsed.events.length) { toast("Aucune note à jouer dans cette tablature"); return; }
    stopPlayback();
    var ctx = audio.ensure();
    var master = ctx.createGain();
    master.gain.value = 1;
    master.connect(audio.bus());
    var rate = opts.rate || c.rate || 1;
    c.rate = rate;
    var bps = 60 / (c.bpm * rate);
    var t0 = ctx.currentTime + 0.15;
    var last = c.parsed.events[c.parsed.events.length - 1];
    var totalSec = (last.time + last.dur) * bps;
    c.parsed.events.forEach(function (ev) {
      var when = t0 + ev.time * bps;
      var dur = Math.max(ev.dur * bps * 0.92, 0.08);
      ev.midis.forEach(function (midi) { audio.note(midi, when, dur, 0.34); });
    });
    playSession = {
      tabId: tabId, master: master, sources: [], rate: rate,
      loop: !!opts.loop, t0: t0, totalSec: totalSec, timer: null
    };
    if (playSession.loop) {
      playSession.timer = setTimeout(function () {
        if (playSession && playSession.tabId === tabId && playSession.loop) {
          playTab(tabId, { loop: true, rate: rate });
        }
      }, totalSec * 1000);
    }
    startTabViz(tabId, t0, totalSec);
    updateTabTools(tabId);
  }

  function stopPlayback() {
    if (!playSession) return;
    var s = playSession;
    playSession = null;
    if (s.timer) clearTimeout(s.timer);
    var now = audio.ctx ? audio.ctx.currentTime : 0;
    try {
      s.master.gain.cancelScheduledValues(now);
      s.master.gain.setValueAtTime(s.master.gain.value, now);
      s.master.gain.linearRampToValueAtTime(0.0001, now + 0.05);
    } catch (e) {}
    s.sources.forEach(function (src) {
      try { src.stop(now + 0.06); } catch (e) {}
    });
    setTimeout(function () { try { s.master.disconnect(); } catch (e) {} }, 150);
    stopTabViz(s.tabId);
    updateTabTools(s.tabId);
  }

  function updateTabTools(tabId) {
    var wrap = document.querySelector('[data-tabwrap="' + tabId + '"]');
    if (!wrap) return;
    var c = TAB_CACHE[tabId];
    var playing = !!(playSession && playSession.tabId === tabId);
    var btn = wrap.querySelector(".tab-play");
    if (btn) btn.textContent = playing ? "\u23f9 Arr\u00eater" : "\u25b6 \u00c9couter";
    wrap.querySelectorAll(".tab-rate").forEach(function (b) {
      var r = parseFloat(b.getAttribute("data-rate"));
      b.classList.toggle("active", playing && r === (playSession ? playSession.rate : (c && c.rate) || 1));
    });
    var lb = wrap.querySelector(".tab-loop");
    if (lb) lb.classList.toggle("active", playing && !!(playSession && playSession.loop));
  }

  function stopAllTabViz() {
    Object.keys(tabViz).forEach(stopTabViz);
  }

  function stopTabViz(tabId) {
    var v = tabViz[tabId];
    if (!v) return;
    v.timeouts.forEach(clearTimeout);
    if (v.interval) clearInterval(v.interval);
    if (v.wrap) {
      v.wrap.querySelectorAll(".tab-note.playing").forEach(function (sp) { sp.classList.remove("playing"); });
      var f = v.wrap.querySelector(".tab-progress-fill");
      if (f) f.style.width = "0%";
      var btn = v.wrap.querySelector(".tab-play");
      if (btn) btn.textContent = "\u25b6 \u00c9couter";
    }
    delete tabViz[tabId];
  }

  function startTabViz(tabId, t0, totalSec) {
    stopAllTabViz();
    var wrap = document.querySelector('[data-tabwrap="' + tabId + '"]');
    if (!wrap) return;
    var c = TAB_CACHE[tabId];
    var pbtn = wrap.querySelector(".tab-play");
    if (pbtn) pbtn.textContent = "\u23f9 Arr\u00eater";
    var spans = {};
    wrap.querySelectorAll(".tab-note").forEach(function (sp) {
      var k = sp.getAttribute("data-midi") + "@" + sp.getAttribute("data-col");
      (spans[k] = spans[k] || []).push(sp);
    });
    var rate = playSession ? playSession.rate : 1;
    var bps = 60 / (c.bpm * rate);
    var timeouts = [];
    c.parsed.events.forEach(function (ev) {
      var delay = Math.max(0, (t0 - audio.ctx.currentTime + ev.time * bps) * 1000);
      var durMs = Math.max(ev.dur * bps * 0.92, 80) * 1000;
      var key = ev.midis[0] + "@" + ev.col;
      timeouts.push(setTimeout(function () {
        (spans[key] || []).forEach(function (sp) { sp.classList.add("playing"); });
      }, delay));
      timeouts.push(setTimeout(function () {
        (spans[key] || []).forEach(function (sp) { sp.classList.remove("playing"); });
      }, delay + durMs));
    });
    var fill = wrap.querySelector(".tab-progress-fill");
    var iv = setInterval(function () {
      var frac = (audio.ctx.currentTime - t0) / totalSec;
      if (fill) fill.style.width = Math.min(100, Math.max(0, frac * 100)) + "%";
      if (frac >= 1) {
        clearInterval(iv);
        if (playSession && playSession.tabId === tabId && !playSession.loop) playSession = null;
        stopTabViz(tabId);
        updateTabTools(tabId);
      }
    }, 40);
    tabViz[tabId] = { timeouts: timeouts, interval: iv, wrap: wrap };
  }

  /* Motif Strudel : une case = une croche, durées exactes via "@n", silence "~". */
  function strudelCodeFromTab(parsed, bpm) {
    var evs = parsed.events;
    if (!evs.length) return "// (aucune note dans cette tablature)";
    var ppb = parsed.ppb || 4;
    var last = evs[evs.length - 1];
    var bars = Math.min(Math.max(Math.ceil((last.time + last.dur) / ppb), 1), 4);
    var slots = bars * ppb * 2;
    var tokens = [], ei = 0;
    for (var s = 0; s < slots; s++) {
      var t = s / 2;
      if (ei < evs.length && Math.abs(evs[ei].time - t) < 0.01) {
        var ev = evs[ei];
        var durSlots = Math.max(1, Math.round(ev.dur * 2));
        tokens.push(ev.midis.map(function (m) { return midiName(m).toLowerCase(); }).join(",") + "@" + durSlots);
        s += durSlots - 1;
        ei++;
      } else tokens.push("~");
    }
    var pat = tokens.join(" ");
    return "// Accompagnement généré depuis la tablature de l'exercice\n" +
      "// Tempo " + bpm + " BPM — le motif boucle automatiquement\n" +
      "// (1 cycle Strudel = 1 temps ; @n = tenue en temps)\n" +
      "setcpm(" + bpm + ")\n" +
      'note("' + pat + '")\n' +
      "  .s(\"sawtooth\")\n" +
      "  .cutoff(520)\n" +
      "  .attack(0.006)\n" +
      "  .release(0.12)\n" +
      "  .gain(0.75)\n" +
      "$: s(\"bd ~ bd ~\").bank(\"RolandTR909\").gain(0.3)\n" +
      '$: s("~ hh*2 ~ hh").bank("RolandTR909").gain(0.12)\n' +
      "// Lancez la lecture dans strudel.cc, puis jouez la tablature par-dessus.";
  }

  /* ---------------- Métronome (Web Audio, hors ligne) ---------------- */

  var metronome = {
    timer: null, nextTime: 0, beat: 0,
    bpm: 70, beatsPerBar: 4, running: false,
    click: function (time, accent) {
      var ctx = audio.ensure();
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = accent ? 1600 : 1050;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(accent ? 0.55 : 0.3, time + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
      o.connect(g); g.connect(ctx.destination);
      o.start(time); o.stop(time + 0.09);
      var delay = Math.max(0, (time - ctx.currentTime) * 1000);
      setTimeout(function () { metronome.pulse(); }, delay);
    },
    pulse: function () {
      $all("[data-metro-dots]").forEach(function (dots) {
        for (var i = 0; i < dots.children.length; i++) {
          dots.children[i].classList.toggle("on", i === metronome.beat);
        }
      });
    },
    schedule: function () {
      var lookahead = 0.12;
      while (this.nextTime < this.ctx.currentTime + lookahead) {
        this.click(this.nextTime, this.beat === 0 && this.beatsPerBar > 1);
        this.beat = (this.beat + 1) % this.beatsPerBar;
        this.nextTime += 60 / this.bpm;
      }
    },
    start: function () {
      if (this.running) return;
      this.ctx = audio.ensure();
      this.beat = 0;
      this.nextTime = this.ctx.currentTime + 0.08;
      var self = this;
      this.timer = setInterval(function () { self.schedule(); }, 25);
      this.running = true;
      this.syncUI();
    },
    stop: function () {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      this.running = false;
      this.pulse();
      this.syncUI();
    },
    toggle: function () {
      if (this.running) this.stop();
      else {
        try { this.start(); }
        catch (e) { toast("Métronome indisponible : " + e.message); }
      }
    },
    setBpm: function (bpm) {
      bpm = Math.min(240, Math.max(30, parseInt(bpm, 10) || 70));
      this.bpm = bpm;
      this.syncUI();
    },
    tapTimes: [],
    tap: function () {
      var now = Date.now();
      this.tapTimes = this.tapTimes.filter(function (t) { return now - t < 2400; });
      this.tapTimes.push(now);
      if (this.tapTimes.length >= 2) {
        var gaps = [];
        for (var i = 1; i < this.tapTimes.length; i++) gaps.push(this.tapTimes[i] - this.tapTimes[i - 1]);
        var avg = gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length;
        this.setBpm(Math.round(60000 / avg));
      }
    },
    syncUI: function () {
      $all("[data-metro]").forEach(function (box) {
        var q = function (sel) { return box.querySelector(sel); };
        var play = q("[data-metro-play]");
        if (play) {
          play.textContent = metronome.running ? "⏸ Stop" : "▶ Démarrer";
          play.classList.toggle("running", metronome.running);
        }
        var range = q("[data-metro-range]");
        if (range) range.value = metronome.bpm;
        var num = q("[data-metro-bpm]");
        if (num) num.value = metronome.bpm;
        var beats = q("[data-metro-beats]");
        if (beats && !metronome.running) beats.value = metronome.beatsPerBar;
        var dots = q("[data-metro-dots]");
        if (dots && dots.children.length !== metronome.beatsPerBar) {
          dots.innerHTML = "";
          for (var i = 0; i < metronome.beatsPerBar; i++) {
            var d = document.createElement("span");
            d.className = "beat-dot";
            dots.appendChild(d);
          }
        }
      });
    }
  };

  function metroHTML() {
    return '<details class="metro-mini" data-metro>' +
      "<summary>⏱ Métronome</summary>" +
      '<div class="metro-controls">' +
      '<button type="button" class="btn btn-small btn-primary" data-metro-play>▶ Démarrer</button>' +
      '<button type="button" class="btn btn-small" data-metro-minus aria-label="Ralentir de 5 BPM">−5</button>' +
      '<input type="range" data-metro-range min="30" max="240" step="1" value="70" aria-label="Tempo du métronome">' +
      '<button type="button" class="btn btn-small" data-metro-plus aria-label="Accélérer de 5 BPM">+5</button>' +
      '<input type="number" data-metro-bpm min="30" max="240" value="70" aria-label="Tempo exact">' +
      '<select data-metro-beats aria-label="Mesure"><option value="2">2 temps</option><option value="3">3 temps</option><option value="4" selected>4 temps</option></select>' +
      '<button type="button" class="btn btn-small" data-metro-tap>TAP</button>' +
      '<span data-metro-dots class="metro-dots" aria-hidden="true"></span>' +
      "</div></details>";
  }

  function wireMetronome() {
    metronome.syncUI();
    $all("[data-metro]").forEach(function (box) {
      var q = function (sel) { return box.querySelector(sel); };
      q("[data-metro-play]").addEventListener("click", function () { metronome.toggle(); });
      q("[data-metro-minus]").addEventListener("click", function () { metronome.setBpm(metronome.bpm - 5); });
      q("[data-metro-plus]").addEventListener("click", function () { metronome.setBpm(metronome.bpm + 5); });
      q("[data-metro-range]").addEventListener("input", function () { metronome.setBpm(this.value); });
      q("[data-metro-bpm]").addEventListener("change", function () { metronome.setBpm(this.value); });
      q("[data-metro-beats]").addEventListener("change", function () {
        metronome.beatsPerBar = parseInt(this.value, 10);
        metronome.beat = 0;
        metronome.syncUI();
      });
      q("[data-metro-tap]").addEventListener("click", function () { metronome.tap(); });
    });
    $all(".bpm-play").forEach(function (b) {
      b.addEventListener("click", function () {
        metronome.setBpm(b.getAttribute("data-bpm"));
        metronome.beatsPerBar = 4;
        metronome.beat = 0;
        if (!metronome.running) metronome.start();
        var det = b.closest ? b.closest("details") : null;
        if (det) det.open = true;
        metronome.syncUI();
        toast("Métronome : " + metronome.bpm + " BPM");
      });
    });
  }

  /* ---------------- Enregistreur audio (IndexedDB, hors ligne) ---------------- */

  var REC_DB = "formation-basse-recs", REC_STORE = "enregistrements";

  function idbOpen() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error("IndexedDB non disponible"));
      var req = indexedDB.open(REC_DB, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(REC_STORE)) {
          db.createObjectStore(REC_STORE, { keyPath: "id", autoIncrement: true });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("IndexedDB indisponible")); };
    });
  }

  function idbRun(mode, fn) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(REC_STORE, mode);
        var out = fn(tx.objectStore(REC_STORE));
        tx.oncomplete = function () { db.close(); resolve(out && out.result); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  }

  function idbAdd(rec) { return idbRun("readwrite", function (st) { return st.add(rec); }); }
  function idbAll() { return idbRun("readonly", function (st) { return st.getAll(); }); }
  function idbDelete(id) { return idbRun("readwrite", function (st) { return st.delete(id); }); }

  var recorder = { media: null, chunks: [], startedAt: 0, timer: null };

  function recorderSupported() {
    return !!(typeof navigator !== "undefined" && navigator.mediaDevices &&
      navigator.mediaDevices.getUserMedia && window.MediaRecorder && window.indexedDB);
  }

  function renderRecorderBox(tag, title, note) {
    var html = '<details class="rec-mini" data-rec-tag="' + esc(tag) + '">' +
      "<summary>🎙 " + esc(title) + "</summary>";
    if (!recorderSupported()) {
      html += "<p class='res-verifie'>L'enregistrement nécessite un navigateur récent (Chrome, Edge ou Safari) et l'accès au microphone. Ouvrez le site dans Chrome pour enregistrer vos prises.</p>";
    } else {
      html += '<div class="rec-controls">' +
        '<button type="button" class="btn btn-small btn-primary" data-rec-start>● Enregistrer</button>' +
        '<span data-rec-status>La prise est stockée dans ce navigateur (hors ligne).</span>' +
        "</div>";
    }
    html += '<div data-rec-list class="rec-list"></div>';
    if (note) html += "<p class='res-verifie'>" + esc(note) + "</p>";
    html += "</details>";
    return html;
  }

  function refreshRecorderList(tag) {
    $all('[data-rec-tag="' + tag + '"] [data-rec-list]').forEach(function (list) {
      idbAll().then(function (all) {
        var mine = (all || []).filter(function (r) { return r.tag === tag; })
          .sort(function (a, b) { return b.id - a.id; });
        if (!mine.length) {
          list.innerHTML = '<p class="res-verifie">Aucun enregistrement pour l\'instant.</p>';
          return;
        }
        list.innerHTML = "";
        mine.forEach(function (r) {
          var item = document.createElement("div");
          item.className = "rec-item";
          var audio = document.createElement("audio");
          audio.controls = true;
          audio.preload = "none";
          audio.src = URL.createObjectURL(r.blob);
          var d = new Date(r.date);
          var meta = document.createElement("div");
          meta.className = "rec-meta";
          meta.textContent = pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1) + "/" + d.getFullYear() +
            " — " + Math.round(r.duree / 1000) + " s";
          var dl = document.createElement("button");
          dl.className = "btn btn-small"; dl.type = "button"; dl.textContent = "⬇ Fichier";
          dl.addEventListener("click", function () {
            var a = document.createElement("a");
            a.href = audio.src;
            a.download = "basse-" + tag.replace(/[^a-z0-9-]/gi, "_") + "-" + r.date.slice(0, 10) + ".webm";
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
          });
          var del = document.createElement("button");
          del.className = "btn btn-small danger"; del.type = "button"; del.textContent = "🗑 Supprimer";
          del.addEventListener("click", function () {
            idbDelete(r.id).then(function () { refreshRecorderList(tag); toast("Enregistrement supprimé"); })
              .catch(function (e) { toast("Suppression impossible : " + e.message); });
          });
          item.appendChild(audio); item.appendChild(meta); item.appendChild(dl); item.appendChild(del);
          list.appendChild(item);
        });
      }).catch(function (e) {
        list.innerHTML = '<p class="res-verifie">Enregistrements indisponibles : ' + esc(e.message) + "</p>";
      });
    });
  }

  function wireRecorderBoxes() {
    $all("[data-rec-tag]").forEach(function (box) {
      var tag = box.getAttribute("data-rec-tag");
      var startBtn = box.querySelector("[data-rec-start]");
      if (!startBtn) return;
      startBtn.addEventListener("click", function () {
        if (recorder.media && recorder.media.state === "recording") {
          if (box.contains(recorder.media._box)) { recorder.media.stop(); return; }
          toast("Un enregistrement est déjà en cours — arrêtez-le d'abord");
          return;
        }
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
          var mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
          var rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
          recorder.media = rec;
          rec._box = box;
          recorder.chunks = [];
          recorder.startedAt = Date.now();
          var status = box.querySelector("[data-rec-status]");
          rec.ondataavailable = function (e) { if (e.data && e.data.size) recorder.chunks.push(e.data); };
          rec.onstop = function () {
            stream.getTracks().forEach(function (t) { t.stop(); });
            if (recorder.timer) clearInterval(recorder.timer);
            var duree = Date.now() - recorder.startedAt;
            var blob = new Blob(recorder.chunks, { type: rec.mimeType || "audio/webm" });
            idbAdd({ tag: tag, blob: blob, date: new Date().toISOString(), duree: duree })
              .then(function () { toast("Enregistrement sauvegardé ✔"); refreshRecorderList(tag); })
              .catch(function (e) { toast("Sauvegarde impossible : " + e.message); });
            startBtn.textContent = "● Enregistrer";
            startBtn.classList.remove("recording");
            if (status) status.textContent = "La prise est stockée dans ce navigateur (hors ligne).";
          };
          rec.start();
          startBtn.textContent = "⏹ Arrêter";
          startBtn.classList.add("recording");
          var sec = 0;
          if (status) status.textContent = "Enregistrement… 0 s";
          recorder.timer = setInterval(function () {
            sec++;
            var s = box.querySelector("[data-rec-status]");
            if (s) s.textContent = "Enregistrement… " + sec + " s";
          }, 1000);
        }).catch(function (e) {
          toast("Micro inaccessible : " + (e.message || e.name || "permission refusée"));
        });
      });
      refreshRecorderList(tag);
    });
  }

  /* ---------------- Strudel (accompagnement en ligne, optionnel) ---------------- */

  function wireStrudelCopies() {
    $all(".strudel-copy").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var box = btn.closest ? btn.closest(".strudel-mini") : null;
        var pre = box ? box.querySelector(".strudel-code") : null;
        if (!pre) return;
        var code = pre.textContent;
        var done = function () { toast("Motif copié — collez-le dans strudel.cc ✔"); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(done, function () { fallbackCopy(code, done); });
        } else fallbackCopy(code, done);
      });
    });
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { toast("Copie impossible : sélectionnez le code manuellement"); }
    document.body.removeChild(ta);
  }

  /* ---------------- Accordeur chromatique (micro, hors ligne) ---------------- */

  function tunerDetectPitch(buf, sampleRate) {
    var SIZE = buf.length, rms = 0, i;
    for (i = 0; i < SIZE; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / SIZE);
    if (rms < 0.015) return -1;
    var r1 = 0, r2 = SIZE - 1, thres = 0.2;
    for (i = 0; i < SIZE / 2; i++) { if (Math.abs(buf[i]) < thres) { r1 = i; break; } }
    for (i = 1; i < SIZE / 2; i++) { if (Math.abs(buf[SIZE - i]) < thres) { r2 = SIZE - i; break; } }
    var seg = buf.slice(r1, r2);
    SIZE = seg.length;
    if (SIZE < 100) return -1;
    var c = new Array(SIZE);
    for (i = 0; i < SIZE; i++) c[i] = 0;
    for (i = 0; i < SIZE; i++) {
      for (var j = 0; j < SIZE - i; j++) c[i] += seg[j] * seg[j + i];
    }
    var d = 0; while (d < SIZE - 1 && c[d] > c[d + 1]) d++;
    var maxval = -1, maxpos = -1;
    for (i = d; i < SIZE; i++) { if (c[i] > maxval) { maxval = c[i]; maxpos = i; } }
    if (maxpos <= 0) return -1;
    var T0 = maxpos;
    var x1 = c[T0 - 1] || 0, x2 = c[T0], x3 = c[T0 + 1] || 0;
    var a = (x1 + x3 - 2 * x2) / 2, b = (x3 - x1) / 2;
    if (a) T0 = T0 - b / (2 * a);
    var freq = sampleRate / T0;
    if (freq < 30 || freq > 500) return -1;
    return freq;
  }

  var tuner = {
    stream: null, analyser: null, raf: null, frame: 0, on: false,
    start: function () {
      var self = this;
      navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      }).then(function (stream) {
        var ctx = audio.ensure();
        self.stream = stream;
        self.analyser = ctx.createAnalyser();
        self.analyser.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(self.analyser);
        self.on = true;
        self.frame = 0;
        var btn = $("#tunerStart");
        if (btn) { btn.textContent = "⏹ Couper le micro"; btn.classList.add("recording"); }
        self.loop();
      }).catch(function (e) {
        toast("Micro inaccessible : " + (e.message || e.name || "permission refusée"));
      });
    },
    stop: function () {
      this.on = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = null;
      if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); });
      this.stream = null; this.analyser = null;
      var btn = $("#tunerStart");
      if (btn) { btn.textContent = "🎤 Activer le micro"; btn.classList.remove("recording"); }
      var n = $("#tunerNote"); if (n) n.textContent = "—";
      var cents = $("#tunerCents"); if (cents) cents.textContent = "";
      var needle = $("#tunerNeedle"); if (needle) needle.style.left = "50%";
      var target = $("#tunerTarget"); if (target) target.textContent = "";
    },
    loop: function () {
      var self = this;
      var buf = new Float32Array(this.analyser.fftSize);
      function tick() {
        if (!self.on) return;
        self.raf = requestAnimationFrame(tick);
        self.frame++;
        if (self.frame % 2) return;
        self.analyser.getFloatTimeDomainData(buf);
        var pitch = tunerDetectPitch(buf, audio.ctx.sampleRate);
        self.display(pitch);
      }
      tick();
    },
    display: function (pitch) {
      var note = $("#tunerNote"), centsEl = $("#tunerCents"), needle = $("#tunerNeedle"), target = $("#tunerTarget");
      if (!note) return;
      if (!pitch) return;
      var midi = Math.round(69 + 12 * Math.log2(pitch / 440));
      var cents = Math.round(1200 * Math.log2(pitch / audio.freqFromMidi(midi)));
      note.textContent = midiName(midi);
      centsEl.textContent = (cents > 0 ? "+" : "") + cents + " cents";
      var clamped = Math.max(-50, Math.min(50, cents));
      needle.style.left = (50 + clamped) + "%";
      needle.classList.toggle("ok", Math.abs(cents) <= 5);
      var best = null, bestD = 99;
      ["E", "A", "D", "G"].forEach(function (sn) {
        var d = ((midi - OPEN_MIDI[sn]) % 12 + 12) % 12;
        if (d > 6) d = 12 - d;
        if (d < bestD) { bestD = d; best = sn; }
      });
      target.textContent = "Comparez à la corde " + best + (bestD === 0 ? " — bonne corde !" : "");
    }
  };

  function wireTuner() {
    var btn = $("#tunerStart");
    if (!btn) return;
    btn.addEventListener("click", function () {
      if (tuner.on) tuner.stop();
      else {
        try { tuner.start(); }
        catch (e) { toast("Accordeur indisponible : " + e.message); }
      }
    });
  }

  /* ---------------- Recherche et filtres ---------------- */

  function seanceSearchText(s, w) {
    var parts = [s.id, s.titre, s.objectif, s.competence, w.titre, w.theme, (w.morceau && w.morceau.nom) || ""];
    (s.exercices || []).forEach(function (ex) { parts.push(ex.nom, ex.description); });
    return parts.join(" ").toLowerCase();
  }

  function searchCore(q, mois, etat, type) {
    var results = [];
    WEEKS.forEach(function (w) {
      if (mois && String(w.mois) !== mois) return;
      w.seances.forEach(function (s) {
        var isFac = s.id.slice(-2) === "-F";
        if (type === "obligatoire" && isFac) return;
        if (type === "facultative" && !isFac) return;
        var done = isSeanceDone(s.id);
        if (etat === "faites" && !done) return;
        if (etat === "a-faire" && done) return;
        if (q && seanceSearchText(s, w).indexOf(q) < 0) return;
        results.push({ s: s, w: w, done: done, isFac: isFac });
      });
    });
    return results;
  }

  function doSearch() {
    var q = ($("#q").value || "").trim().toLowerCase();
    var mois = $("#qMois").value;
    var etat = $("#qEtat").value;
    var type = $("#qType").value;
    var out = $("#qResults");
    var results = searchCore(q, mois, etat, type);
    var html = "<p class='res-verifie'>" + results.length + " séance" + (results.length === 1 ? "" : "s") + " trouvée" + (results.length === 1 ? "" : "s") + "</p>";
    results.forEach(function (r) {
      html += '<div class="card search-hit">' +
        "<a href='#/seance/" + r.s.id + "'><strong>" + esc(r.s.id) + " — " + esc(r.s.titre) + "</strong></a>" +
        "<div class='meta'>Semaine " + r.w.semaine + " · " + esc(r.w.titre) + "</div>" +
        (r.isFac ? chip("Facultative", "blue") : chip("Obligatoire", "accent")) +
        (r.done ? chip("Réalisée", "green") : "") +
        "</div>";
    });
    out.innerHTML = html;
  }

  function renderRecherche() {
    var moisOpts = "";
    for (var i = 1; i <= 6; i++) moisOpts += "<option value='" + i + "'>Mois " + i + "</option>";
    return "<h1>Recherche dans la formation</h1>" +
      "<p class='subtitle'>Retrouvez une séance par mot-clé, par mois, par état ou par type.</p>" +
      '<div class="card search-form">' +
      '<input type="search" id="q" placeholder="Ex. : slap, pentatonique, Billie Jean, syncopé…" aria-label="Recherche">' +
      '<div class="search-filters">' +
      '<select id="qMois" aria-label="Mois"><option value="">Tous les mois</option>' + moisOpts + "</select>" +
      '<select id="qEtat" aria-label="État"><option value="">Toutes les séances</option><option value="faites">Réalisées</option><option value="a-faire">À faire</option></select>' +
      '<select id="qType" aria-label="Type"><option value="">Obligatoires et facultatives</option><option value="obligatoire">Obligatoires</option><option value="facultative">Facultatives</option></select>' +
      '<button type="button" class="btn btn-small" id="qReset">Réinitialiser</button>' +
      "</div></div>" +
      '<div id="qResults"></div>';
  }

  function wireSearch() {
    if (!$("#q")) return;
    var t = null;
    $("#q").addEventListener("input", function () {
      if (t) clearTimeout(t);
      t = setTimeout(doSearch, 120);
    });
    ["#qMois", "#qEtat", "#qType"].forEach(function (sel) {
      $(sel).addEventListener("change", doSearch);
    });
    $("#qReset").addEventListener("click", function () {
      $("#q").value = ""; $("#qMois").value = ""; $("#qEtat").value = ""; $("#qType").value = "";
      doSearch();
    });
    doSearch();
  }

  function wireGlobalSearch() {
    var input = $("#globalSearch");
    if (!input) return;
    var out = $("#globalResults");
    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase();
      if (q.length < 2) { out.hidden = true; out.innerHTML = ""; return; }
      var res = searchCore(q, "", "", "").slice(0, 8);
      out.innerHTML = res.length ? res.map(function (r) {
        return "<a href='#/seance/" + r.s.id + "'><strong>" + esc(r.s.id) + " — " + esc(r.s.titre) + "</strong>" +
          "<span class='meta'>Semaine " + r.w.semaine + (r.done ? " · réalisée" : "") + "</span></a>";
      }).join("") : "<span class='search-empty'>Aucune séance trouvée</span>";
      out.hidden = false;
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { out.hidden = true; input.blur(); }
    });
  }

  function closeGlobalSearch() {
    var input = $("#globalSearch"), out = $("#globalResults");
    if (out) { out.hidden = true; out.innerHTML = ""; }
    if (input) input.value = "";
  }

  function wireNoteClicks() {
    document.body.addEventListener("click", function (e) {
      if (!e.target || !e.target.closest) return;
      var el = e.target.closest(".fret-note, .ref-note");
      if (!el) return;
      try { audio.ensure(); } catch (err) { toast("Audio indisponible : " + err.message); return; }
      if (el.classList.contains("ref-note")) {
        var sn = el.getAttribute("data-string");
        var midi = audio.openString(sn);
        toast("Corde " + sn + " — " + midiName(midi));
      } else {
        var m = parseInt(el.getAttribute("data-midi"), 10);
        audio.note(m, audio.ctx.currentTime + 0.02, 1.2, 0.4);
      }
    });
    document.body.addEventListener("click", function (e) {
      if (!e.target || !e.target.closest) return;
      if (!e.target.closest("#topSearch")) {
        var out = $("#globalResults");
        if (out) out.hidden = true;
      }
    });
  }

  /* ---------------- Routeur ---------------- */

  function route() {
    var hash = location.hash || "#/";
    var main = $("#main");
    var html = "";
    var m;

    stopPlayback();
    if (!/^#\/seance\//.test(hash) && metronome.running) metronome.stop();
    if (hash !== "#/reference" && tuner.on) tuner.stop();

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
    } else if (hash === "#/recherche") {
      html = renderRecherche(); setActiveNav("recherche");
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
    wireMetronome();
    wireRecorderBoxes();
    wireStrudelCopies();
    wireTuner();
    wireSearch();
    wireExportImport("#exportBtn2", "#importBtn2", "#importFile2");
  }

  function wireSeanceEvents() {
    wireVideoEmbeds($("#main"));
    $all(".tab-play").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-tab");
        if (playSession && playSession.tabId === id) { stopPlayback(); return; }
        try { playTab(id); }
        catch (e) { toast("Lecture impossible : " + e.message); }
      });
    });
    $all(".tab-rate").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-tab");
        var rate = parseFloat(b.getAttribute("data-rate"));
        try { playTab(id, { rate: rate, loop: !!(playSession && playSession.tabId === id && playSession.loop) }); }
        catch (e) { toast("Lecture impossible : " + e.message); }
      });
    });
    $all(".tab-loop").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-tab");
        if (playSession && playSession.tabId === id) {
          playSession.loop = !playSession.loop;
          if (playSession.loop) {
            var s = playSession;
            s.timer = setTimeout(function () {
              if (playSession && playSession.tabId === id && playSession.loop) {
                playTab(id, { loop: true, rate: playSession ? playSession.rate : s.rate });
              }
            }, Math.max(0, (s.t0 + s.totalSec - audio.ctx.currentTime) * 1000));
          } else if (s.timer) clearTimeout(s.timer);
          updateTabTools(id);
          toast(playSession && playSession.loop ? "Boucle activée" : "Boucle désactivée");
        } else {
          try { playTab(id, { loop: true }); }
          catch (e) { toast("Lecture impossible : " + e.message); }
        }
      });
    });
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
    wireGlobalSearch();
    wireNoteClicks();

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
      closeGlobalSearch();
      route();
    });

    route();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
