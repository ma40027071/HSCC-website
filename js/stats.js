/* Turns raw matches into scorecards, results and per-player statistics. */
const Stats = {
  prepare(m) {
    const x = { ...m };
    x.ourRuns = m.bat.reduce((s, r) => s + r[1], 0) + (m.extras || 0);
    x.ourWkts = m.bat.filter(r => r[5]).length;
    x.ourOvers = m.ourOvers || String(m.overs);
    const us = x.ourRuns, th = m.oppScore.runs;
    if (us > th) { x.out = "W"; x.result = m.batFirst ? `Won by ${us - th} runs` : `Won by ${10 - x.ourWkts} wickets`; }
    else if (us < th) { x.out = "L"; x.result = m.batFirst ? `Lost by ${10 - m.oppScore.wkts} wickets` : `Lost by ${th - us} runs`; }
    else { x.out = "T"; x.result = "Match tied"; }
    return x;
  },
  build(players, matches) {
    const ms = matches.map(m => this.prepare(m)).sort((a, b) => b.date.localeCompare(a.date));
    const by = {};
    players.forEach(p => by[p.id] = this.player(p.id, ms));
    return { matches: ms, by };
  },
  player(id, ms) {
    const s = { m: 0, inn: 0, no: 0, runs: 0, b: 0, f: 0, sx: 0, hs: 0, hsNo: false, fifty: 0, hundred: 0, bInn: 0, bb: 0, br: 0, wk: 0, bestW: 0, bestR: 0, log: [] };
    [...ms].reverse().forEach(m => {
      const bt = m.bat.find(r => r[0] === id), bw = m.bowl.filter(r => r[0] === id);
      if (!bt && !bw.length) return;
      s.m++;
      if (bt) {
        s.inn++; if (!bt[5]) s.no++; s.runs += bt[1]; s.b += bt[2]; s.f += bt[3]; s.sx += bt[4];
        if (bt[1] > s.hs || (bt[1] === s.hs && !bt[5])) { s.hs = bt[1]; s.hsNo = !bt[5]; }
        if (bt[1] >= 100) s.hundred++; else if (bt[1] >= 50) s.fifty++;
      }
      bw.forEach(r => {
        s.bInn++; s.bb += U.balls(r[1]); s.br += r[2]; s.wk += r[3];
        if (r[3] > s.bestW || (r[3] === s.bestW && r[2] < s.bestR)) { s.bestW = r[3]; s.bestR = r[2]; }
      });
      s.log.push({ m, bat: bt, bowl: bw });
    });
    s.avg = (s.inn - s.no) > 0 ? (s.runs / (s.inn - s.no)).toFixed(1) : "-";
    s.sr = s.b > 0 ? (s.runs / s.b * 100).toFixed(1) : "-";
    s.eco = s.bb > 0 ? (s.br / (s.bb / 6)).toFixed(2) : "-";
    s.best = s.bInn > 0 ? `${s.bestW}/${s.bestR}` : "-";
    s.hsTxt = s.inn > 0 ? s.hs + (s.hsNo ? "*" : "") : "-";
    s.log.reverse();
    return s;
  }
};
