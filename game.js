// Game rules: XP, ranks and badges. Everything is worked out from your logged
// conversations, so changing a rule here re-scores your whole history.
window.GAME = (function () {
  "use strict";

  var BASE_XP = { hello: 10, short: 20, real: 35, skipped: 0 };
  var NAME_XP = 10, FOLLOW_XP = 25, BRAVE_XP = 10, DAILY_XP = 15, LEVEL_XP = 5;

  var RANKS = [
    { xp: 0,    name: "Quiet Starter" },
    { xp: 100,  name: "Ice Breaker" },
    { xp: 250,  name: "Small Talker" },
    { xp: 450,  name: "Conversation Starter" },
    { xp: 700,  name: "Connector" },
    { xp: 1000, name: "Campus Regular" },
    { xp: 1400, name: "Social Pro" }
  ];

  function done(entries) { return entries.filter(function (e) { return e.length !== "skipped"; }); }

  // XP for one entry, with the reasons, given whether it was the first of its day.
  function scoreEntry(e, firstOfDay) {
    if (e.length === "skipped") return { total: 0, parts: [] };
    var parts = [[BASE_XP[e.length], e.length === "real" ? "real conversation" : e.length === "short" ? "short chat" : "hello"]];
    if (e.learnedName) parts.push([NAME_XP, "learned a name"]);
    if (e.followUp) parts.push([FOLLOW_XP, "made plans / swapped contacts"]);
    if (e.level > 1) parts.push([LEVEL_XP * (e.level - 1), "level " + e.level + " bonus"]);
    if (e.stressBefore >= 7) parts.push([BRAVE_XP, "bravery bonus"]);
    if (firstOfDay) parts.push([DAILY_XP, "first of the day"]);
    return { total: parts.reduce(function (t, p) { return t + p[0]; }, 0), parts: parts };
  }

  function scoreAll(entries) {
    var seen = {}, total = 0, last = null;
    entries.forEach(function (e) {
      var first = e.length !== "skipped" && !seen[e.date];
      if (first) seen[e.date] = true;
      last = scoreEntry(e, first);
      total += last.total;
    });
    return { total: total, last: last };
  }

  function rankFor(xp) {
    var i = 0;
    while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
    return { index: i, rank: RANKS[i], next: RANKS[i + 1] || null };
  }

  // ---- streaks ----
  function dayNum(k) { var p = k.split("-"); return Math.round(new Date(+p[0], +p[1] - 1, +p[2]).getTime() / 864e5); }
  function bestStreak(entries) {
    var days = Object.keys(done(entries).reduce(function (m, e) { m[e.date] = 1; return m; }, {})).map(dayNum).sort(function (a, b) { return a - b; });
    var best = 0, run = 0;
    days.forEach(function (d, i) { run = i && d === days[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
    return best;
  }

  // ---- badges ----
  var BADGES = [
    { id: "first",    icon: "👋", name: "First Words",    desc: "Complete your first challenge.",
      test: function (d) { return d.length >= 1; } },
    { id: "five",     icon: "🖐️", name: "High Five",      desc: "Complete 5 challenges.",
      test: function (d) { return d.length >= 5; } },
    { id: "ten",      icon: "🔟", name: "Double Digits",  desc: "Complete 10 challenges.",
      test: function (d) { return d.length >= 10; } },
    { id: "real5",    icon: "💬", name: "Real Talk",      desc: "Have 5 real (2+ minute) conversations.",
      test: function (d) { return d.filter(function (e) { return e.length === "real"; }).length >= 5; } },
    { id: "names5",   icon: "📇", name: "Name Collector", desc: "Learn 5 new names.",
      test: function (d) { return d.filter(function (e) { return e.learnedName; }).length >= 5; } },
    { id: "follow1",  icon: "🤝", name: "Connected",      desc: "Swap contacts or make plans with someone.",
      test: function (d) { return d.some(function (e) { return e.followUp; }); } },
    { id: "follow3",  icon: "🕸️", name: "Networker",      desc: "Swap contacts or make plans 3 times.",
      test: function (d) { return d.filter(function (e) { return e.followUp; }).length >= 3; } },
    { id: "brave",    icon: "🦁", name: "Brave Heart",    desc: "Do a challenge when your stress was 8 or higher.",
      test: function (d) { return d.some(function (e) { return e.stressBefore >= 8; }); } },
    { id: "calm",     icon: "😌", name: "Cool Down",      desc: "Drop your stress by 4+ points in one conversation.",
      test: function (d) { return d.some(function (e) { return e.stressBefore - e.stressAfter >= 4; }); } },
    { id: "streak3",  icon: "🔥", name: "On a Roll",      desc: "Reach a 3-day streak.",
      test: function (d, all) { return bestStreak(all) >= 3; } },
    { id: "streak7",  icon: "📆", name: "Week Warrior",   desc: "Reach a 7-day streak.",
      test: function (d, all) { return bestStreak(all) >= 7; } },
    { id: "explorer", icon: "🧭", name: "Explorer",       desc: "Complete challenges in 4 different places.",
      test: function (d) { return Object.keys(d.reduce(function (m, e) { if (e.place && e.place !== "all") m[e.place] = 1; return m; }, {})).length >= 4; } },
    { id: "career3",  icon: "💼", name: "Career Builder", desc: "Complete 3 career & networking challenges.",
      test: function (d) { return d.filter(function (e) { return /^c\d-/.test(e.challengeId); }).length >= 3; } },
    { id: "lvl3",     icon: "⭐", name: "Level Up",       desc: "Complete a level 3 challenge.",
      test: function (d) { return d.some(function (e) { return e.level >= 3; }); } },
    { id: "lvl5",     icon: "🏆", name: "Top Tier",       desc: "Complete a level 5 challenge.",
      test: function (d) { return d.some(function (e) { return e.level >= 5; }); } }
  ];

  function earnedBadges(entries) {
    var d = done(entries);
    return BADGES.filter(function (b) { return b.test(d, entries); }).map(function (b) { return b.id; });
  }

  return {
    RANKS: RANKS, BADGES: BADGES, BASE_XP: BASE_XP,
    scoreAll: scoreAll, rankFor: rankFor, earnedBadges: earnedBadges, bestStreak: bestStreak,
    LEVEL_XP: LEVEL_XP, DAILY_XP: DAILY_XP
  };
})();
