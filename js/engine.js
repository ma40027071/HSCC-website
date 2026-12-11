/* HSCC scoring engine: pure functions, no UI. Everything is derived from the ball-by-ball log. */
const E = {
  ov(legal){ return Math.floor(legal/6) + "." + (legal % 6); },
  newInnings(side){ return { side, balls:[], striker:null, non:null, bowler:null, lastBowler:null, order:[], done:false, why:"" }; },
  ballTotal(b){ if (b.ex==="wd") return 1+(b.exn||0); if (b.ex==="nb") return 1+(b.bat||0); if (b.ex==="b"||b.ex==="lb") return b.exn||0; return b.bat||0; },
  physical(b){ if (b.ex==="wd"||b.ex==="b"||b.ex==="lb") return b.exn||0; return b.bat||0; },
  maxWk(m, inn){ return inn.side==="us" ? Math.max(1, m.xi.length-1) : 10; },
  summ(inn){
    const s = { runs:0, wkts:0, legal:0, ex:{wd:0,nb:0,b:0,lb:0,total:0}, bat:{}, bowl:{}, fow:[], fld:{} };
    let ob = { bowler:null, runs:0, legal:0, mixed:false };
    inn.order.forEach(id => s.bat[id] = {r:0,b:0,f:0,s:0,out:null});
    inn.balls.forEach(b => {
      const t = this.ballTotal(b); s.runs += t;
      if (b.legal) s.legal++;
      if (b.ex==="wd") { s.ex.wd += 1+(b.exn||0); s.ex.total += 1+(b.exn||0); }
      else if (b.ex==="nb") { s.ex.nb += 1; s.ex.total += 1; }
      else if (b.ex==="b" || b.ex==="lb") { s.ex[b.ex] += b.exn||0; s.ex.total += b.exn||0; }
      if (b.striker && s.bat[b.striker]) {
        const x = s.bat[b.striker];
        if (b.ex !== "wd") x.b++;
        if (b.ex==="b" || b.ex==="lb" || b.ex==="wd") {} else { x.r += b.bat||0; if (b.bat===4) x.f++; if (b.bat===6) x.s++; }
      }
      if (b.bowler) {
        const w = s.bowl[b.bowler] || (s.bowl[b.bowler] = {legal:0,r:0,w:0,mdn:0,dots:0});
        const ch = b.ex==="wd" ? 1+(b.exn||0) : b.ex==="nb" ? 1+(b.bat||0) : (b.ex==="b"||b.ex==="lb") ? 0 : (b.bat||0);
        if (b.legal) { w.legal++; if (ch===0) w.dots++; }
        w.r += ch;
        if (b.wk && b.wk.kind !== "Run out") w.w++;
        if (ob.bowler && ob.bowler !== b.bowler) ob.mixed = true;
        ob.bowler = ob.bowler || b.bowler; ob.runs += ch; if (b.legal) ob.legal++;
        if (b.legal && ob.legal === 6) { if (!ob.mixed && ob.runs === 0) w.mdn++; ob = { bowler:null, runs:0, legal:0, mixed:false }; }
      }
      if (inn.side === "opp" && b.wk && b.wk.by) { const f = s.fld[b.wk.by] || (s.fld[b.wk.by] = {ct:0,st:0,ro:0}); if (b.wk.kind === "Caught") f.ct++; else if (b.wk.kind === "Stumped") f.st++; else if (b.wk.kind === "Run out") f.ro++; }
      if (b.wk) { s.wkts++; s.fow.push({score:s.runs, wk:s.wkts, who:b.wk.who||null, legal:s.legal}); if (b.wk.who && s.bat[b.wk.who]) s.bat[b.wk.who].out = b.wk.kind; }
    });
    return s;
  },
  target(m){ return this.summ(m.innings[0]).runs + 1; },
  overBalls(inn){
    let start = 0, legal = 0;
    inn.balls.forEach((b,i) => { if (b.legal) { legal++; if (legal % 6 === 0) start = i+1; } });
    return inn.balls.slice(start);
  },
  label(b){
    if (b.wk) return "W";
    if (b.ex==="wd") return "Wd" + (b.exn ? "+"+b.exn : "");
    if (b.ex==="nb") return "Nb" + (b.bat ? "+"+b.bat : "");
    if (b.ex==="b") return (b.exn||0) + "b";
    if (b.ex==="lb") return (b.exn||0) + "lb";
    return String(b.bat||0);
  },
  /* Apply one delivery. ball: {bat, ex:null|wd|nb|b|lb, exn, wk:{kind,who}|null, newBat:id|null} */
  commit(m, ball){
    const inn = m.innings[m.cur], us = inn.side==="us";
    ball.legal = ball.ex !== "wd" && ball.ex !== "nb";
    ball.striker = us ? inn.striker : null;
    ball.bowler = us ? null : inn.bowler;
    const newBat = ball.newBat; delete ball.newBat;
    inn.balls.push(ball);
    if (us && this.physical(ball) % 2 === 1) { const t = inn.striker; inn.striker = inn.non; inn.non = t; }
    if (us && ball.wk) {
      if (inn.striker === ball.wk.who) inn.striker = newBat || null;
      else if (inn.non === ball.wk.who) inn.non = newBat || null;
      if (newBat) inn.order.push(newBat);
    }
    const s = this.summ(inn);
    if (ball.legal && s.legal % 6 === 0) {
      if (us) { const t = inn.striker; inn.striker = inn.non; inn.non = t; }
      else { inn.lastBowler = inn.bowler; inn.bowler = null; }
    }
    if (s.wkts >= this.maxWk(m, inn)) { inn.done = true; inn.why = "All out"; }
    else if (s.legal >= m.overs*6) { inn.done = true; inn.why = "Overs complete"; }
    else if (m.cur === 1 && s.runs >= this.target(m)) { inn.done = true; inn.why = "Target reached"; }
  },
  result(m){
    const a = this.summ(m.innings.find(i=>i.side==="us")), b = this.summ(m.innings.find(i=>i.side==="opp"));
    const batFirst = m.innings[0].side==="us";
    if (a.runs > b.runs) return { out:"W", text: batFirst ? `Won by ${a.runs-b.runs} runs` : `Won by ${10-a.wkts} wickets` };
    if (a.runs < b.runs) return { out:"L", text: batFirst ? `Lost by ${10-b.wkts} wickets` : `Lost by ${b.runs-a.runs} runs` };
    return { out:"T", text:"Match tied" };
  },
  /* Convert a finished match to the stored record. Old fields stay the same; new ones are added at the end. */
  toRow(m){
    const us = m.innings.find(i=>i.side==="us"), opp = m.innings.find(i=>i.side==="opp");
    const su = this.summ(us), so = this.summ(opp);
    return { id:m.id, date:m.date, opp:m.opp, venue:m.venue||"", overs:m.overs, batFirst:m.innings[0].side==="us",
      extras: su.ex.total, ourOvers: this.ov(su.legal), oppScore:{ runs:so.runs, wkts:so.wkts, overs:this.ov(so.legal) },
      bat: us.order.map(id => { const x = su.bat[id]; return [id, x.r, x.b, x.f, x.s, !!x.out]; }),
      bowl: Object.keys(so.bowl).map(id => { const w = so.bowl[id]; return [id, Math.floor(w.legal/6) + (w.legal%6)/10, w.r, w.w, w.mdn, w.dots]; }),
      format: m.format || "Club", xi: m.xi || [],
      field: Object.keys(so.fld).map(id => [id, so.fld[id].ct, so.fld[id].st, so.fld[id].ro]),
      parts: this.partnerships(us).map(p => ({ a:p.a, b:p.b, runs:p.runs, balls:p.balls, out:p.out })),
      source:"hscc" };
  },
  /* Free hit: the next ball after a no-ball (wides in between do not use it up) */
  freeHit(inn){
    for (let i = inn.balls.length - 1; i >= 0; i--) { const b = inn.balls[i]; if (b.ex === "wd") continue; return b.ex === "nb"; }
    return false;
  },
  /* Batting partnerships (only for our innings: opposition batters are not tracked) */
  partnerships(inn){
    const out = []; if (inn.side !== "us" || inn.order.length < 2) return out;
    let a = inn.order[0], b = inn.order[1], next = 2, runs = 0, balls = 0;
    inn.balls.forEach(x => {
      runs += this.ballTotal(x); if (x.legal) balls++;
      if (x.wk) {
        out.push({ a, b, runs, balls, out: true });
        const nb = inn.order.length > next ? inn.order[next++] : null;
        if (a === x.wk.who) a = nb; else if (b === x.wk.who) b = nb;
        runs = 0; balls = 0;
      }
    });
    if (a && b && (balls || runs || !inn.done)) out.push({ a, b, runs, balls, out: false });
    return out;
  },
  /* Ball-by-ball commentary lines, newest first */
  commentary(m, nameOf, limit){
    const lines = [];
    m.innings.forEach((inn, ii) => {
      if (ii > m.cur) return;
      let legal = 0;
      inn.balls.forEach(b => {
        if (b.legal) legal++;
        const n = b.legal ? legal : legal + 1, ov = Math.floor((n - 1) / 6), bl = (n - 1) % 6 + 1;
        const who = inn.side === "us" ? (b.striker ? nameOf(b.striker) : "") : (b.bowler ? nameOf(b.bowler) : "");
        let t;
        if (b.wk) t = "OUT! " + b.wk.kind + (b.wk.who ? ", " + nameOf(b.wk.who) : "") + (b.bat || b.exn ? " (" + (b.bat || b.exn) + " run" + ((b.bat || b.exn) > 1 ? "s" : "") + " completed)" : "");
        else if (b.ex === "wd") t = "Wide" + (b.exn ? " + " + b.exn : "");
        else if (b.ex === "nb") t = "No ball" + (b.bat ? ", " + b.bat + " off the bat" : "") + ". Free hit next";
        else if (b.ex === "b") t = (b.exn || 0) + " bye" + (b.exn === 1 ? "" : "s");
        else if (b.ex === "lb") t = (b.exn || 0) + " leg bye" + (b.exn === 1 ? "" : "s");
        else if (b.bat === 4) t = "FOUR";
        else if (b.bat === 6) t = "SIX";
        else t = b.bat ? b.bat + " run" + (b.bat > 1 ? "s" : "") : "no run";
        lines.push({ i: ii, o: ov + "." + bl, who, t, k: b.wk ? "w" : (b.ex ? "x" : (b.bat === 4 ? "f" : (b.bat === 6 ? "s" : ""))) });
      });
    });
    return lines.reverse().slice(0, limit || 40);
  },
  /* Small public snapshot for the live page */
  pub(m, nameOf){
    const inn = m.innings[m.cur], s = this.summ(inn);
    const sr = (r, b) => b ? (r / b * 100).toFixed(0) : "0";
    const out = { id:m.id, opp:m.opp, venue:m.venue||"", overs:m.overs, status:m.status, cur:m.cur, liveUrl:m.liveUrl||"",
      updated:Date.now(), side:inn.side, done:inn.done, why:inn.why||"", target: m.cur===1 ? this.target(m) : 0,
      freeHit: !inn.done && this.freeHit(inn),
      innings: m.innings.map(i => { const x = this.summ(i); return {side:i.side, runs:x.runs, wkts:x.wkts, legal:x.legal, ex:x.ex.total,
        fow: x.fow.map(f => ({score:f.score, wk:f.wk, legal:f.legal||0, who:f.who ? nameOf(f.who) : ""})) }; }),
      over: this.overBalls(inn).map(b => this.label(b)),
      comm: this.commentary(m, nameOf, 40) };
    if (inn.side==="us") out.bat = [inn.striker, inn.non].filter(Boolean).map(id => { const b = s.bat[id]; return {name:nameOf(id), r:b.r, b:b.b, f:b.f, s:b.s, sr:sr(b.r,b.b), strike:id===inn.striker}; });
    else if (inn.bowler) { const w = s.bowl[inn.bowler] || {legal:0,r:0,w:0}; out.bowler = {name:nameOf(inn.bowler), o:this.ov(w.legal), r:w.r, w:w.w}; }
    /* scorecard: our batting, our bowling, extras, still to bat */
    const us = m.innings.find(i => i.side === "us"), opp = m.innings.find(i => i.side === "opp");
    const su = this.summ(us), so = this.summ(opp);
    out.card = {
      bat: us.order.map(id => { const b = su.bat[id]; return {name:nameOf(id), r:b.r, b:b.b, f:b.f, s:b.s, sr:sr(b.r,b.b), out:b.out, now: us === inn && (id === us.striker || id === us.non)}; }),
      yet: m.xi.filter(id => !us.order.includes(id)).map(nameOf),
      ex: su.ex,
      bowl: Object.keys(so.bowl).map(id => { const w = so.bowl[id]; return {name:nameOf(id), o:this.ov(w.legal), r:w.r, w:w.w, eco: w.legal ? (w.r/(w.legal/6)).toFixed(1) : "0.0"}; })
    };
    out.part = this.partnerships(us).map(p => ({a:nameOf(p.a), b:nameOf(p.b), runs:p.runs, balls:p.balls, out:p.out}));
    return out;
  }
};
