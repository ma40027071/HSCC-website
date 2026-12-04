/* HSCC scoring engine: pure functions, no UI. Everything is derived from the ball-by-ball log. */
const E = {
  ov(legal){ return Math.floor(legal/6) + "." + (legal % 6); },
  newInnings(side){ return { side, balls:[], striker:null, non:null, bowler:null, lastBowler:null, order:[], done:false, why:"" }; },
  ballTotal(b){ if (b.ex==="wd") return 1+(b.exn||0); if (b.ex==="nb") return 1+(b.bat||0); if (b.ex==="b"||b.ex==="lb") return b.exn||0; return b.bat||0; },
  physical(b){ if (b.ex==="wd"||b.ex==="b"||b.ex==="lb") return b.exn||0; return b.bat||0; },
  maxWk(m, inn){ return inn.side==="us" ? Math.max(1, m.xi.length-1) : 10; },
  summ(inn){
    const s = { runs:0, wkts:0, legal:0, ex:{wd:0,nb:0,b:0,lb:0,total:0}, bat:{}, bowl:{}, fow:[] };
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
        const w = s.bowl[b.bowler] || (s.bowl[b.bowler] = {legal:0,r:0,w:0});
        if (b.legal) w.legal++;
        if (b.ex==="wd") w.r += 1+(b.exn||0); else if (b.ex==="nb") w.r += 1+(b.bat||0); else if (b.ex!=="b" && b.ex!=="lb") w.r += b.bat||0;
        if (b.wk && b.wk.kind !== "Run out") w.w++;
      }
      if (b.wk) { s.wkts++; s.fow.push({score:s.runs, wk:s.wkts, who:b.wk.who||null}); if (b.wk.who && s.bat[b.wk.who]) s.bat[b.wk.who].out = b.wk.kind; }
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
  /* Convert a finished match to the website's record format */
  toRow(m){
    const us = m.innings.find(i=>i.side==="us"), opp = m.innings.find(i=>i.side==="opp");
    const su = this.summ(us), so = this.summ(opp);
    return { id:m.id, date:m.date, opp:m.opp, venue:m.venue||"", overs:m.overs, batFirst:m.innings[0].side==="us",
      extras: su.ex.total, ourOvers: this.ov(su.legal), oppScore:{ runs:so.runs, wkts:so.wkts, overs:this.ov(so.legal) },
      bat: us.order.map(id => { const x = su.bat[id]; return [id, x.r, x.b, x.f, x.s, !!x.out]; }),
      bowl: Object.keys(so.bowl).map(id => { const w = so.bowl[id]; return [id, Math.floor(w.legal/6) + (w.legal%6)/10, w.r, w.w]; }),
      source:"hscc" };
  },
  /* Small public snapshot for the live page */
  pub(m, nameOf){
    const inn = m.innings[m.cur], s = this.summ(inn);
    const out = { id:m.id, opp:m.opp, venue:m.venue||"", overs:m.overs, status:m.status, cur:m.cur, liveUrl:m.liveUrl||"",
      updated:Date.now(), side:inn.side, done:inn.done, why:inn.why||"", target: m.cur===1 ? this.target(m) : 0,
      innings: m.innings.map(i => { const x = this.summ(i); return {side:i.side, runs:x.runs, wkts:x.wkts, legal:x.legal}; }),
      over: this.overBalls(inn).map(b => this.label(b)) };
    if (inn.side==="us") out.bat = [inn.striker, inn.non].filter(Boolean).map(id => { const b = s.bat[id]; return {name:nameOf(id), r:b.r, b:b.b, strike:id===inn.striker}; });
    else if (inn.bowler) { const w = s.bowl[inn.bowler] || {legal:0,r:0,w:0}; out.bowler = {name:nameOf(inn.bowler), o:this.ov(w.legal), r:w.r, w:w.w}; }
    return out;
  }
};
