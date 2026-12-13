(function () {
  "use strict";

  var KEY = "ccc-network-v1";
  var $ = function (id) { return document.getElementById(id); };

  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.contacts)) return d; } catch (e) { /* ignore */ }
    return { pitch: {}, contacts: [] };
  }
  var data = load();
  function save() { localStorage.setItem(KEY, JSON.stringify(data)); }

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function addDays(k, n) {
    var p = k.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2] + n);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function nice(k) {
    if (!k) return "";
    var p = k.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  function blank(v) { return v && v.trim() ? v.trim() : "____"; }

  function copyText(text, btn) {
    function done() { var t = btn.textContent; btn.textContent = "Copied!"; setTimeout(function () { btn.textContent = t; }, 1200); }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
      ta.remove();
    }
  }

  // ---------- pitch ----------
  var FIELDS = ["name", "year", "major", "school", "interest", "did", "goal"];
  function pitchText() {
    var p = data.pitch;
    return "Hi, I'm " + blank(p.name) + ". I'm a " + blank(p.year) + " studying " + blank(p.major) + " at " + blank(p.school) + ". " +
      "I'm really interested in " + blank(p.interest) + ". Recently, " + blank(p.did) + ". " +
      "Right now I'm looking for " + blank(p.goal) + ". What do you do, and how did you get into it?";
  }
  function renderPitch() { $("pitch-out").textContent = pitchText(); renderTemplates(); }
  FIELDS.forEach(function (f) {
    var el = $("p-" + f);
    el.value = data.pitch[f] || "";
    el.addEventListener("input", function () { data.pitch[f] = el.value; save(); renderPitch(); });
  });
  $("copy-pitch").addEventListener("click", function () { copyText(pitchText(), this); });

  var timerId = null;
  $("timer-btn").addEventListener("click", function () {
    var btn = this, left = 30;
    if (timerId) { clearInterval(timerId); timerId = null; btn.textContent = "⏱️ Practice: 30-second timer"; $("timer").textContent = ""; return; }
    btn.textContent = "Stop";
    $("timer").textContent = "30s: go!";
    timerId = setInterval(function () {
      left--;
      if (left <= 0) {
        clearInterval(timerId); timerId = null;
        $("timer").textContent = "Time! Did you finish and ask them a question?";
        btn.textContent = "⏱️ Try again";
      } else {
        $("timer").textContent = left + "s";
      }
    }, 1000);
  });

  // ---------- contacts ----------
  function status(c) {
    if (c.followedUp) return { cls: "ok", text: "✅ Followed up" };
    if (!c.due) return { cls: "", text: "No follow-up date" };
    var t = today();
    if (c.due < t) return { cls: "late", text: "⚠️ Overdue (" + nice(c.due) + ")" };
    if (c.due === t) return { cls: "late", text: "📌 Follow up today" };
    return { cls: "", text: "Follow up by " + nice(c.due) };
  }

  function renderContacts() {
    var list = $("contact-list");
    var t = today();
    $("c-total").textContent = data.contacts.length;
    $("c-due").textContent = data.contacts.filter(function (c) { return !c.followedUp && c.due && c.due <= t; }).length;
    $("c-done").textContent = data.contacts.filter(function (c) { return c.followedUp; }).length;
    list.innerHTML = "";
    if (!data.contacts.length) {
      list.innerHTML = '<p class="muted">No contacts yet. After you meet someone professional, add them here the same day.</p>';
    }
    // Due first, then upcoming, then done.
    var order = data.contacts.slice().sort(function (a, b) {
      if (a.followedUp !== b.followedUp) return a.followedUp ? 1 : -1;
      return (a.due || "9999") < (b.due || "9999") ? -1 : 1;
    });
    order.forEach(function (c) {
      var st = status(c);
      var card = document.createElement("div");
      card.className = "contact";
      var top = document.createElement("div");
      top.className = "contact-top";
      var who = document.createElement("div");
      var nm = document.createElement("strong"); nm.textContent = c.name; who.appendChild(nm);
      if (c.company) { var co = document.createElement("span"); co.className = "muted"; co.textContent = " · " + c.company; who.appendChild(co); }
      var badge = document.createElement("span"); badge.className = "status " + st.cls; badge.textContent = st.text;
      top.appendChild(who); top.appendChild(badge);
      card.appendChild(top);
      var info = [];
      if (c.where) info.push("Met at " + c.where + (c.met ? " on " + nice(c.met) : ""));
      if (c.reach) info.push("Reach: " + c.reach);
      if (c.talked) info.push("Talked about: " + c.talked);
      info.forEach(function (line) { var p = document.createElement("div"); p.className = "muted"; p.style.fontSize = "0.9rem"; p.textContent = line; card.appendChild(p); });
      var row = document.createElement("div"); row.className = "row"; row.style.marginTop = "8px";
      function btn(label, fn, ghost) {
        var b = document.createElement("button"); b.type = "button"; b.className = "btn small" + (ghost ? " ghost" : "");
        b.textContent = label; b.addEventListener("click", fn); row.appendChild(b);
      }
      btn("Write a message", function () { $("tpl-contact").value = c.id; renderTemplates(); $("templates").scrollIntoView({ behavior: "smooth" }); }, false);
      if (!c.followedUp) {
        btn("Mark followed up", function () { c.followedUp = true; c.followedOn = today(); save(); renderContacts(); }, true);
      } else {
        btn("Check in again in 30 days", function () { c.followedUp = false; c.due = addDays(today(), 30); save(); renderContacts(); }, true);
      }
      btn("Remove", function () {
        if (confirm("Remove " + c.name + " from your contacts?")) {
          data.contacts = data.contacts.filter(function (x) { return x.id !== c.id; }); save(); renderContacts();
        }
      }, true);
      card.appendChild(row);
      list.appendChild(card);
    });
    renderContactSelect();
  }

  var form = $("contact-form");
  form.due.value = addDays(today(), 1);
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    data.contacts.push({
      id: "c" + Date.now(),
      name: form.cname.value.trim(), company: form.company.value.trim(), where: form.where.value.trim(),
      reach: form.reach.value.trim(), talked: form.talked.value.trim(), due: form.due.value,
      met: today(), followedUp: false
    });
    save();
    form.reset();
    form.due.value = addDays(today(), 1);
    renderContacts();
  });

  $("export-contacts").addEventListener("click", function () {
    var q = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var rows = [["name", "company_role", "where_met", "date_met", "how_to_reach", "talked_about", "follow_up_by", "followed_up"].join(",")]
      .concat(data.contacts.map(function (c) {
        return [c.name, c.company, c.where, c.met, c.reach, c.talked, c.due, c.followedUp ? "yes" : "no"].map(q).join(",");
      }));
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
    a.download = "networking-contacts-" + today() + ".csv";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // ---------- templates ----------
  function renderContactSelect() {
    var sel = $("tpl-contact"), keep = sel.value;
    sel.innerHTML = "";
    var o = document.createElement("option"); o.value = ""; o.textContent = "(no contact, leave blanks)"; sel.appendChild(o);
    data.contacts.forEach(function (c) {
      var x = document.createElement("option"); x.value = c.id; x.textContent = c.name + (c.company ? " · " + c.company : ""); sel.appendChild(x);
    });
    sel.value = data.contacts.some(function (c) { return c.id === keep; }) ? keep : "";
    renderTemplates();
  }
  $("tpl-contact").addEventListener("change", renderTemplates);

  var TEMPLATES = [
    { title: "LinkedIn connection note", when: "Right after you meet someone (keep it under 300 characters).",
      text: function (c, p) { return "Hi " + first(c) + ", it was great meeting you at " + blank(c.where) + ". I enjoyed talking about " + blank(c.talked) + ". I'd love to stay in touch! – " + blank(p.name); } },
    { title: "Thank-you email (within 24 hours)", when: "After a career fair, speaker event, coffee chat or informational interview.",
      text: function (c, p) {
        return "Subject: Thank you, great to meet you at " + blank(c.where) + "\n\nHi " + first(c) + ",\n\nThank you for taking the time to talk with me at " + blank(c.where) +
          ". I really appreciated what you shared about " + blank(c.talked) + ".\n\nI'm a " + blank(p.year) + " studying " + blank(p.major) + " at " + blank(p.school) +
          ", and I'm looking for " + blank(p.goal) + ". I'd love to stay in touch, and I'll keep you posted on how things go.\n\nThanks again,\n" + blank(p.name);
      } },
    { title: "Informational interview request", when: "To an alum or professional you'd like to learn from.",
      text: function (c, p) {
        return "Hi " + first(c) + ",\n\nMy name is " + blank(p.name) + ", and I'm a " + blank(p.year) + " studying " + blank(p.major) + " at " + blank(p.school) +
          ". I'm interested in " + blank(p.interest) + ", and I'd love to hear about your path to " + blank(c.company) +
          ".\n\nWould you have 15–20 minutes for a quick call or coffee in the next few weeks? I'm happy to work around your schedule.\n\nThank you,\n" + blank(p.name);
      } },
    { title: "Check-in update", when: "A few weeks or months later, to keep the connection going.",
      text: function (c, p) {
        return "Hi " + first(c) + ",\n\nHope you're doing well! We met at " + blank(c.where) + ", and I wanted to share a quick update: ____.\n\nYour advice about " +
          blank(c.talked) + " really helped. Thanks again, and I hope to cross paths soon.\n\nBest,\n" + blank(p.name);
      } }
  ];
  function first(c) { return c.name ? c.name.split(" ")[0] : "____"; }

  function renderTemplates() {
    var id = $("tpl-contact").value;
    var c = data.contacts.filter(function (x) { return x.id === id; })[0] || {};
    var box = $("tpl-list");
    box.innerHTML = "";
    TEMPLATES.forEach(function (t) {
      var d = document.createElement("details");
      d.className = "tpl";
      var s = document.createElement("summary"); s.textContent = t.title; d.appendChild(s);
      var w = document.createElement("div"); w.className = "muted"; w.style.fontSize = "0.85rem"; w.textContent = t.when; d.appendChild(w);
      var ta = document.createElement("textarea"); ta.rows = 7; ta.value = t.text(c, data.pitch); ta.style.marginTop = "8px"; d.appendChild(ta);
      var b = document.createElement("button"); b.type = "button"; b.className = "btn small"; b.style.marginTop = "6px"; b.textContent = "Copy message";
      b.addEventListener("click", function () { copyText(ta.value, b); });
      d.appendChild(b);
      box.appendChild(d);
    });
  }

  renderPitch();
  renderContacts();
})();
