(function () {
  "use strict";

  var STORE_KEY = "ccc-data-v1";
  var TO_LEVEL_UP = 3; // completed challenges at a level before the next one unlocks
  var LENGTH_LABEL = { hello: "Just a hello", short: "Short chat", real: "Real conversation", skipped: "Skipped" };

  // ---------- storage ----------
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(STORE_KEY));
      if (d && Array.isArray(d.entries)) return d;
    } catch (e) { /* fall through */ }
    return { level: 1, entries: [], swaps: {} };
  }
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(data)); }
  var data = load();
  if (!data.swaps) data.swaps = {};

  // ---------- dates ----------
  function dayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function parseDay(k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function weekStart(d) { // Monday
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var dow = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - dow);
    return x;
  }
  function fmtShort(d) { return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }); }

  // ---------- challenge choice ----------
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function pool(level) { return CHALLENGES.filter(function (c) { return c.level === level; }); }
  function todaysChallenge() {
    var p = pool(data.level);
    var today = dayKey();
    var swaps = data.swaps[today + "|" + data.level] || 0;
    // Prefer challenges not yet completed at this level.
    var doneIds = data.entries.filter(function (e) { return e.length !== "skipped"; }).map(function (e) { return e.challengeId; });
    var fresh = p.filter(function (c) { return doneIds.indexOf(c.id) === -1; });
    var list = fresh.length ? fresh : p;
    return list[(hash(today) + swaps) % list.length];
  }

  // ---------- elements ----------
  var $ = function (id) { return document.getElementById(id); };
  var current = null;

  function renderLevelSelect() {
    var sel = $("level-select");
    sel.innerHTML = "";
    var unlocked = unlockedLevel();
    LEVELS.forEach(function (l) {
      var o = document.createElement("option");
      o.value = l.level;
      o.textContent = l.level + " · " + l.name + (l.level > unlocked ? " (locked)" : "");
      o.disabled = l.level > unlocked;
      if (l.level === data.level) o.selected = true;
      sel.appendChild(o);
    });
  }

  function completedAt(level) {
    return data.entries.filter(function (e) { return e.level === level && e.length !== "skipped"; }).length;
  }
  function unlockedLevel() {
    var u = 1;
    while (u < LEVELS.length && completedAt(u) >= TO_LEVEL_UP) u++;
    return u;
  }

  function renderChallenge() {
    current = todaysChallenge();
    var lv = LEVELS[data.level - 1];
    var done = completedAt(data.level);
    var left = Math.max(0, TO_LEVEL_UP - done);
    $("level-pill").textContent = "Level " + lv.level + " · " + lv.name +
      (data.level < LEVELS.length ? (left ? " · " + left + " more to unlock the next level" : " · next level unlocked") : "");
    $("challenge-title").textContent = current.title;
    $("challenge-desc").textContent = current.desc;
    var ul = $("challenge-starters");
    ul.innerHTML = "";
    current.starters.forEach(function (s) {
      var li = document.createElement("li");
      li.textContent = "“" + s + "”";
      ul.appendChild(li);
    });
    $("challenge-tip").textContent = "Tip: " + current.tip;
    renderLevelSelect();
  }

  function showStep(name) {
    ["before", "after", "done"].forEach(function (s) { $("step-" + s).hidden = s !== name; });
  }

  // ---------- logging ----------
  function addEntry(entry) {
    var before = unlockedLevel();
    data.entries.push(entry);
    var after = unlockedLevel();
    var msg;
    if (entry.length === "skipped") {
      msg = "No problem. Logged as skipped. Tomorrow is a new challenge.";
    } else {
      msg = "Nice work! Logged.";
      if (after > before) {
        data.level = after;
        msg += " You unlocked Level " + after + ": " + LEVELS[after - 1].name + ".";
      }
      if (entry.stressAfter < entry.stressBefore) msg += " Your stress went from " + entry.stressBefore + " to " + entry.stressAfter + ".";
    }
    save();
    $("done-msg").textContent = msg;
    showStep("done");
    renderChallenge();
    renderStats();
  }

  function readRange(id) { return parseInt($(id).value, 10); }

  // ---------- stats ----------
  function renderStats() {
    var real = data.entries.filter(function (e) { return e.length !== "skipped"; });
    var ws = weekStart(new Date()).getTime();
    $("t-week").textContent = real.filter(function (e) { return parseDay(e.date).getTime() >= ws; }).length;
    $("t-names").textContent = real.filter(function (e) { return e.learnedName; }).length;
    $("t-follow").textContent = real.filter(function (e) { return e.followUp; }).length;
    $("t-streak").textContent = streak(real);

    // stress: compare first 3 vs latest 3 "before" ratings
    var s = $("stress-summary");
    if (real.length >= 2) {
      var avg = function (arr, k) { return arr.reduce(function (t, e) { return t + e[k]; }, 0) / arr.length; };
      var n = Math.min(3, Math.floor(real.length / 2)) || 1;
      var first = real.slice(0, n), last = real.slice(-n);
      var a = avg(first, "stressBefore").toFixed(1), b = avg(last, "stressBefore").toFixed(1);
      var allBefore = avg(real, "stressBefore").toFixed(1), allAfter = avg(real, "stressAfter").toFixed(1);
      var which = n === 1 ? ["Your first conversation was", "your latest was"] : ["Your first " + n + " averaged", "your latest " + n + " averaged"];
      s.textContent = which[0] + " " + a + "/10 before talking; " + which[1] + " " + b +
        "/10. On average you go from " + allBefore + " before to " + allAfter + " after.";
    } else {
      s.textContent = "Log a few conversations to see this.";
    }

    renderChart(real);
    renderHistory();
  }

  function streak(real) {
    var days = {};
    real.forEach(function (e) { days[e.date] = true; });
    var d = new Date();
    if (!days[dayKey(d)]) d.setDate(d.getDate() - 1); // today not done yet: count from yesterday
    var n = 0;
    while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  function renderChart(real) {
    var box = $("week-chart");
    $("chart-empty").hidden = real.length > 0;
    if (!real.length) { box.innerHTML = ""; return; }

    // last 8 weeks, ending this week
    var weeks = [];
    var thisWeek = weekStart(new Date());
    for (var i = 7; i >= 0; i--) {
      var w = new Date(thisWeek); w.setDate(w.getDate() - i * 7);
      weeks.push({ start: w, count: 0 });
    }
    real.forEach(function (e) {
      var t = weekStart(parseDay(e.date)).getTime();
      weeks.forEach(function (w) { if (w.start.getTime() === t) w.count++; });
    });

    var W = 640, H = 200, padL = 28, padB = 24, padT = 10;
    var max = Math.max(4, Math.max.apply(null, weeks.map(function (w) { return w.count; })));
    var step = max <= 6 ? 1 : max <= 14 ? 2 : 5;
    max = Math.ceil(max / step) * step;
    var plotW = W - padL, plotH = H - padB - padT;
    var slot = plotW / weeks.length, bw = Math.min(40, slot * 0.6);
    var y = function (v) { return padT + plotH - (v / max) * plotH; };

    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Conversations per week, last 8 weeks">';
    svg += '<g class="grid">';
    for (var v = 0; v <= max; v += step) {
      svg += '<line x1="' + padL + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/>';
    }
    svg += '</g><g class="axis">';
    for (v = 0; v <= max; v += step) {
      svg += '<text x="' + (padL - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + "</text>";
    }
    weeks.forEach(function (w, i) {
      var cx = padL + slot * i + slot / 2;
      svg += '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle">' + (i === weeks.length - 1 ? "This wk" : fmtShort(w.start)) + "</text>";
    });
    svg += "</g>";
    weeks.forEach(function (w, i) {
      var cx = padL + slot * i + slot / 2, x = cx - bw / 2;
      var label = "Week of " + fmtShort(w.start) + ": " + w.count + " conversation" + (w.count === 1 ? "" : "s");
      svg += '<rect class="hit" data-i="' + i + '" x="' + (padL + slot * i) + '" y="' + padT + '" width="' + slot + '" height="' + plotH + '"><title>' + label + "</title></rect>";
      if (w.count > 0) {
        var top = y(w.count), base = y(0), h = base - top, r = Math.min(4, h);
        // rounded top, square base
        svg += '<path class="bar" data-i="' + i + '" d="M' + x + "," + base + " V" + (top + r) + " Q" + x + "," + top + " " + (x + r) + "," + top +
          " H" + (x + bw - r) + " Q" + (x + bw) + "," + top + " " + (x + bw) + "," + (top + r) + " V" + base + ' Z"/>';
      }
    });
    svg += "</svg>";
    box.innerHTML = svg + '<div class="tooltip" hidden></div>';

    var tip = box.querySelector(".tooltip");
    box.querySelectorAll(".hit").forEach(function (r) {
      r.addEventListener("mouseenter", function () {
        var i = +r.getAttribute("data-i"), w = weeks[i];
        var rect = box.getBoundingClientRect(), scale = rect.width / W;
        tip.textContent = "Week of " + fmtShort(w.start) + ": " + w.count + " conversation" + (w.count === 1 ? "" : "s");
        tip.style.left = (padL + slot * i + slot / 2) * scale + "px";
        tip.style.top = y(w.count) * scale + "px";
        tip.hidden = false;
        var b = box.querySelector('.bar[data-i="' + i + '"]'); if (b) b.classList.add("active");
      });
      r.addEventListener("mouseleave", function () {
        tip.hidden = true;
        box.querySelectorAll(".bar.active").forEach(function (b) { b.classList.remove("active"); });
      });
    });
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function titleOf(id) { var c = CHALLENGES.filter(function (x) { return x.id === id; })[0]; return c ? c.title : id; }

  function renderHistory() {
    var wrap = $("history-wrap");
    if (!data.entries.length) { wrap.innerHTML = '<p class="muted">Nothing logged yet.</p>'; return; }
    var rows = data.entries.slice().reverse().map(function (e) {
      var extra = [];
      if (e.learnedName) extra.push("learned name");
      if (e.followUp) extra.push("follow-up");
      return "<tr><td>" + esc(fmtShort(parseDay(e.date))) + "</td><td>" + esc(titleOf(e.challengeId)) +
        (e.note ? '<div class="muted">' + esc(e.note) + "</div>" : "") + "</td><td>" + esc(LENGTH_LABEL[e.length]) +
        (extra.length ? '<div class="muted">' + extra.join(", ") + "</div>" : "") + "</td><td>" +
        (e.length === "skipped" ? e.stressBefore : e.stressBefore + " → " + e.stressAfter) + "</td></tr>";
    }).join("");
    wrap.innerHTML = '<table class="log"><thead><tr><th>Date</th><th>Challenge</th><th>Result</th><th>Stress</th></tr></thead><tbody>' + rows + "</tbody></table>";
  }

  function exportCsv() {
    var head = ["date", "level", "challenge", "result", "learned_name", "follow_up", "stress_before", "stress_after", "note"];
    var q = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [head.join(",")].concat(data.entries.map(function (e) {
      return [e.date, e.level, titleOf(e.challengeId), LENGTH_LABEL[e.length], e.learnedName ? "yes" : "no", e.followUp ? "yes" : "no",
        e.stressBefore, e.length === "skipped" ? "" : e.stressAfter, e.note || ""].map(q).join(",");
    }));
    var blob = new Blob([lines.join("\n")], { type: "text/csv" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "conversation-challenge-" + dayKey() + ".csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---------- wire up ----------
  $("today-date").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  ["stress-before", "stress-after"].forEach(function (id) {
    $(id).addEventListener("input", function () { $(id + "-out").textContent = $(id).value; });
  });

  $("level-select").addEventListener("change", function () {
    data.level = parseInt(this.value, 10); save(); renderChallenge(); showStep("before");
  });
  $("swap-btn").addEventListener("click", function () {
    var k = dayKey() + "|" + data.level;
    data.swaps[k] = (data.swaps[k] || 0) + 1; save(); renderChallenge();
  });
  $("did-it-btn").addEventListener("click", function () {
    $("stress-after").value = $("stress-before").value;
    $("stress-after-out").textContent = $("stress-before").value;
    showStep("after");
  });
  $("skip-btn").addEventListener("click", function () {
    addEntry({ date: dayKey(), level: data.level, challengeId: current.id, length: "skipped",
      learnedName: false, followUp: false, stressBefore: readRange("stress-before"), stressAfter: null, note: "" });
  });
  $("cancel-btn").addEventListener("click", function () { showStep("before"); });
  $("step-after").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = ev.target;
    addEntry({ date: dayKey(), level: data.level, challengeId: current.id, length: f.talk.value,
      learnedName: f.gotname.checked, followUp: f.followup.checked,
      stressBefore: readRange("stress-before"), stressAfter: readRange("stress-after"), note: $("note").value.trim() });
    f.reset(); $("note").value = "";
  });
  $("another-btn").addEventListener("click", function () { showStep("before"); });
  $("export-btn").addEventListener("click", exportCsv);
  $("reset-btn").addEventListener("click", function () {
    if (confirm("Delete all your logged conversations? This can't be undone. Export a CSV first if you want to keep them.")) {
      data = { level: 1, entries: [], swaps: {} }; save(); renderChallenge(); renderStats(); showStep("before");
    }
  });

  renderChallenge();
  renderStats();
})();
