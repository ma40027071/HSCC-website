/* Player and team statistics. Pure functions: matches in, numbers out.
   A "match" is the stored record (bat, bowl, field, format, xi, parts...). Old matches without the newer fields still work. */
const PS = (() => {
  const FORMATS = ["T10", "T20", "Club", "ODI", "Test"];
  const MIN = { avgInns: 2, srBalls: 20, ecoBalls: 12 }; /* qualifiers for average / strike-rate / economy leaderboards */

  /* One row per player per match */
  function rowsFromMatch(m) {
    const map = {};
    const g = (id) => map[id] || (map[id] = { pid: id, mid: m.id, date: m.date, opp: m.opp, fmt: m.format || "Club", bat: null, bowl: null, fld: { ct: 0, st: 0, ro: 0 } });
    (m.xi || []).forEach(g);
    (m.bat || []).forEach((r) => { g(r[0]).bat = { r: r[1], b: r[2], f: r[3], s: r[4], out: !!r[5] }; });
    (m.bowl || []).forEach((r) => { g(r[0]).bowl = { balls: U.balls(r[1]), r: r[2], w: r[3], mdn: r[4] == null ? null : r[4], dots: r[5] == null ? null : r[5] }; });
    (m.field || []).forEach((r) => { g(r[0]).fld = { ct: r[1] || 0, st: r[2] || 0, ro: r[3] || 0 }; });
    return Object.values(map);
  }
  const rowsOf = (matches) => matches.flatMap(rowsFromMatch);
  const inFmt = (rows, fmt) => (fmt && fmt !== "All" ? rows.filter((x) => x.fmt === fmt) : rows);

  /* MVP points for one player in one match, split by skill */
  function mvpRow(x) {
    let bat = 0, bowl = 0;
    if (x.bat) {
      const r = x.bat.r;
      if (r >= 10) bat += Math.floor(r / 10);
      if (r >= 50) bat += 1;
      if (r >= 100) bat += 1;
      if (r >= 10 && x.bat.b > 0 && (r / x.bat.b) * 100 >= 130) bat += 1;
    }
    if (x.bowl) { bowl += 2 * x.bowl.w; if (x.bowl.w >= 3) bowl += 1; if (x.bowl.w >= 5) bowl += 1; }
    const fld = x.fld.ct + x.fld.st + x.fld.ro;
    return { bat, bowl, fld, total: bat + bowl + fld };
  }

  const fix = (v, d) => (isFinite(v) ? v.toFixed(d) : "-");
  /* Add up a list of rows (one player, any matches) */
  function agg(rows) {
    const a = { mat: rows.length, bat: { inns: 0, no: 0, runs: 0, balls: 0, f: 0, s: 0, hs: 0, hsNo: false, n30: 0, n50: 0, n100: 0, duck: 0 },
      bowl: { inns: 0, balls: 0, runs: 0, w: 0, bestW: 0, bestR: 0, w3: 0, w5: 0, mdn: 0, dots: 0, mdnKnown: false, dotsKnown: false },
      fld: { ct: 0, st: 0, ro: 0 }, mvp: { bat: 0, bowl: 0, fld: 0, total: 0 } };
    rows.forEach((x) => {
      const b = x.bat, w = x.bowl, p = mvpRow(x);
      if (b) {
        const t = a.bat; t.inns++; if (!b.out) t.no++; t.runs += b.r; t.balls += b.b; t.f += b.f; t.s += b.s;
        if (b.r > t.hs || (b.r === t.hs && !b.out)) { t.hs = b.r; t.hsNo = !b.out; }
        if (b.r >= 100) t.n100++; else if (b.r >= 50) t.n50++; else if (b.r >= 30) t.n30++;
        if (b.out && b.r === 0) t.duck++;
      }
      if (w && w.balls > 0) {
        const t = a.bowl; t.inns++; t.balls += w.balls; t.runs += w.r; t.w += w.w;
        if (w.w > t.bestW || (w.w === t.bestW && w.r < t.bestR) || t.inns === 1) { if (t.inns === 1 || w.w > t.bestW || (w.w === t.bestW && w.r < t.bestR)) { t.bestW = w.w; t.bestR = w.r; } }
        if (w.w >= 5) t.w5++; else if (w.w >= 3) t.w3++;
        if (w.mdn != null) { t.mdn += w.mdn; t.mdnKnown = true; }
        if (w.dots != null) { t.dots += w.dots; t.dotsKnown = true; }
      }
      a.fld.ct += x.fld.ct; a.fld.st += x.fld.st; a.fld.ro += x.fld.ro;
      a.mvp.bat += p.bat; a.mvp.bowl += p.bowl; a.mvp.fld += p.fld; a.mvp.total += p.total;
    });
    const t = a.bat, w = a.bowl, outs = t.inns - t.no;
    t.avg = outs > 0 ? t.runs / outs : NaN; t.sr = t.balls > 0 ? (t.runs / t.balls) * 100 : NaN;
    t.hsTxt = t.inns ? t.hs + (t.hsNo ? "*" : "") : "-";
    w.avg = w.w > 0 ? w.runs / w.w : NaN; w.eco = w.balls > 0 ? w.runs / (w.balls / 6) : NaN; w.sr = w.w > 0 ? w.balls / w.w : NaN;
    w.best = w.inns ? w.bestW + "/" + w.bestR : "-";
    w.overs = Math.floor(w.balls / 6) + "." + (w.balls % 6);
    return a;
  }

  /* Team figures from prepared matches (Stats.prepare adds .out and .batFirst) */
  function teamSummary(matches) {
    const t = { played: matches.length, won: 0, lost: 0, tied: 0, chased: 0, defended: 0 };
    matches.forEach((m) => {
      if (m.out === "W") { t.won++; if (m.batFirst) t.defended++; else t.chased++; } else if (m.out === "L") t.lost++; else t.tied++;
    });
    return t;
  }
  function bestPartnerships(matches, n) {
    const l = [];
    matches.forEach((m) => (m.parts || []).forEach((p) => { if (p.runs > 0) l.push({ ...p, mid: m.id, opp: m.opp, date: m.date }); }));
    return l.sort((a, b) => b.runs - a.runs || a.balls - b.balls).slice(0, n || 5);
  }

  /* Leaderboard: entries [{id, a}] -> top n by getter. dir "desc" (default) or "asc". */
  function board(entries, get, o) {
    o = o || {}; const dir = o.dir === "asc" ? 1 : -1;
    return entries.map((e) => ({ id: e.id, v: get(e.a) })).filter((x) => x.v != null && isFinite(x.v) && (o.dir === "asc" || x.v > 0) && (!o.q || o.q(entries.find((e) => e.id === x.id).a)))
      .sort((p, q) => dir * (p.v - q.v)).slice(0, o.n || 5);
  }

  return { FORMATS, MIN, rowsFromMatch, rowsOf, inFmt, mvpRow, agg, fix, teamSummary, bestPartnerships, board };
})();
