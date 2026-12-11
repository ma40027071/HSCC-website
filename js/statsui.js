/* Stats screens shared by the website and the app: player page stats and team stats page.
   ctx: { nameOf(id), playerHref(id), matchHref(id) } */
const SUI = (() => {
  const { esc } = U;
  const fmtTabs = (cur, attr) => ["All", ...PS.FORMATS].map((f) => `<button class="fchip ${cur === f ? "on" : ""}" data-${attr}="${f}">${f}</button>`).join("");
  const kv = (a, b) => `<div><b>${esc(a)}</b><span>${esc(b)}</span></div>`;
  const n1 = (v) => PS.fix(v, 1), n2 = (v) => PS.fix(v, 2);
  const known = (ok, v) => (ok ? v : "-");

  /* ---------- player ---------- */
  function player(slot, rows, ctx) {
    let fmt = "All";
    const draw = () => {
      const rs = PS.inFmt(rows, fmt), a = PS.agg(rs), b = a.bat, w = a.bowl;
      const log = [...rs].sort((x, y) => y.date.localeCompare(x.date)).map((x) => `<tr><td><a href="${esc(ctx.matchHref(x.mid))}">vs ${esc(x.opp)}</a><div class="sub">${esc(U.fmtDate(x.date))}</div></td><td>${esc(x.fmt)}</td>
        <td>${x.bat ? x.bat.r + (x.bat.out ? "" : "*") + " (" + x.bat.b + ")" : "-"}</td><td>${x.bowl && x.bowl.balls ? x.bowl.w + "/" + x.bowl.r : "-"}</td><td>${x.fld.ct + x.fld.st + x.fld.ro || "-"}</td></tr>`).join("");
      slot.innerHTML = `<div class="filters" style="margin-top:14px">${fmtTabs(fmt, "pf")}</div>
        <h3 class="sui-h">Batting</h3><div class="kv">${kv(a.mat, "Matches")}${kv(b.inns, "Innings")}${kv(b.runs, "Runs")}${kv(b.hsTxt, "High score")}${kv(n1(b.avg), "Average")}${kv(n1(b.sr), "Strike rate")}
          ${kv(b.n30, "30s")}${kv(b.n50, "50s")}${kv(b.n100, "100s")}${kv(b.f, "Fours")}${kv(b.s, "Sixes")}${kv(b.balls, "Balls")}${kv(b.duck, "Ducks")}${kv(b.no, "Not outs")}</div>
        <h3 class="sui-h">Bowling</h3><div class="kv">${kv(a.mat, "Matches")}${kv(w.inns, "Innings")}${kv(w.balls, "Balls")}${kv(w.runs, "Runs")}${kv(w.w, "Wickets")}${kv(w.best, "Best")}
          ${kv(n1(w.avg), "Average")}${kv(n2(w.eco), "Economy")}${kv(n1(w.sr), "Strike rate")}${kv(w.w3, "3W")}${kv(w.w5, "5W")}${kv(known(w.mdnKnown, w.mdn), "Maidens")}${kv(known(w.dotsKnown, w.dots), "Dots")}</div>
        <h3 class="sui-h">Fielding</h3><div class="kv">${kv(a.fld.ct, "Catches")}${kv(a.fld.st, "Stumpings")}${kv(a.fld.ro, "Run outs")}</div>
        <h3 class="sui-h">MVP points <a class="link" id="pts">How?</a></h3><div class="kv">${kv(a.mvp.bat, "Batting")}${kv(a.mvp.bowl, "Bowling")}${kv(a.mvp.fld, "Fielding")}</div>
        <div class="sui-total">Total <b>${a.mvp.total}</b></div>
        <h2>Match log</h2><div class="box"><table><tr><th>Match</th><th>Fmt</th><th>Bat</th><th>Bowl</th><th>Ct</th></tr>${log || '<tr><td colspan="5" class="empty">No matches</td></tr>'}</table></div>`;
      slot.querySelectorAll("[data-pf]").forEach((x) => (x.onclick = () => { fmt = x.dataset.pf; draw(); }));
      slot.querySelector("#pts").onclick = pointsModal;
    };
    draw();
  }

  /* ---------- team ---------- */
  function team(slot, matches, ctx) {
    let fmt = "All", tab = "bat";
    const draw = () => {
      const ms = fmt === "All" ? matches : matches.filter((m) => (m.format || "Club") === fmt);
      const rows = PS.rowsOf(ms), by = {};
      rows.forEach((r) => (by[r.pid] || (by[r.pid] = [])).push(r));
      const ents = Object.keys(by).map((id) => ({ id, a: PS.agg(by[id]) }));
      const T = PS.teamSummary(ms), M = PS.MIN;
      const tile = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
      const tbl = (title, list, show) => `<div><h3 class="sui-h2">${esc(title)}</h3><div class="box"><table>${list.map((x) => `<tr><td><a href="${esc(ctx.playerHref(x.id))}">${esc(ctx.nameOf(x.id))}</a></td><td><b>${esc(show(x))}</b></td></tr>`).join("") || '<tr><td class="empty">No data yet</td></tr>'}</table></div></div>`;
      const B = (title, get, o, show) => tbl(title, PS.board(ents, get, o).map((x) => ({ id: x.id, v: x.v, a: ents.find((e) => e.id === x.id).a })), show);
      let body = "";
      if (tab === "bat") body = `<div class="two">
        ${B("Most runs", (a) => a.bat.runs, {}, (x) => x.a.bat.runs)}${B("Highest score", (a) => a.bat.hs, {}, (x) => x.a.bat.hsTxt)}
        ${B("Best average", (a) => a.bat.avg, { q: (a) => a.bat.inns >= M.avgInns }, (x) => n1(x.a.bat.avg))}${B("Best strike rate", (a) => a.bat.sr, { q: (a) => a.bat.balls >= M.srBalls }, (x) => n1(x.a.bat.sr))}
        ${B("Most 30s", (a) => a.bat.n30, {}, (x) => x.a.bat.n30)}${B("Most 50s", (a) => a.bat.n50, {}, (x) => x.a.bat.n50)}${B("Most 100s", (a) => a.bat.n100, {}, (x) => x.a.bat.n100)}
        ${B("Most sixes", (a) => a.bat.s, {}, (x) => x.a.bat.s)}${B("Most fours", (a) => a.bat.f, {}, (x) => x.a.bat.f)}${B("Most balls faced", (a) => a.bat.balls, {}, (x) => x.a.bat.balls)}${B("Most ducks", (a) => a.bat.duck, {}, (x) => x.a.bat.duck)}</div>`;
      else if (tab === "bowl") body = `<div class="two">
        ${B("Most wickets", (a) => a.bowl.w, {}, (x) => x.a.bowl.w)}${B("Best figures", (a) => (a.bowl.w > 0 ? a.bowl.bestW * 1000 - a.bowl.bestR : null), {}, (x) => x.a.bowl.best)}
        ${B("Best average", (a) => a.bowl.avg, { dir: "asc", q: (a) => a.bowl.w > 0 }, (x) => n1(x.a.bowl.avg))}${B("Best economy", (a) => a.bowl.eco, { dir: "asc", q: (a) => a.bowl.balls >= M.ecoBalls }, (x) => n2(x.a.bowl.eco))}
        ${B("Best strike rate", (a) => a.bowl.sr, { dir: "asc", q: (a) => a.bowl.w > 0 }, (x) => n1(x.a.bowl.sr))}${B("Most 3W", (a) => a.bowl.w3, {}, (x) => x.a.bowl.w3)}${B("Most 5W", (a) => a.bowl.w5, {}, (x) => x.a.bowl.w5)}
        ${B("Most maidens", (a) => a.bowl.mdn, {}, (x) => x.a.bowl.mdn)}${B("Most balls bowled", (a) => a.bowl.balls, {}, (x) => x.a.bowl.balls)}${B("Most dot balls", (a) => a.bowl.dots, {}, (x) => x.a.bowl.dots)}</div>`;
      else if (tab === "fld") body = `<div class="two">${B("Most catches", (a) => a.fld.ct, {}, (x) => x.a.fld.ct)}${B("Most stumpings", (a) => a.fld.st, {}, (x) => x.a.fld.st)}${B("Most run outs", (a) => a.fld.ro, {}, (x) => x.a.fld.ro)}</div>`;
      else {
        const l = [...ents].sort((p, q) => q.a.mvp.total - p.a.mvp.total).filter((e) => e.a.mvp.total > 0);
        body = `<p><a class="link" id="pts">Points system</a></p><div class="box"><table><tr><th>Player</th><th>Mat</th><th>Bat</th><th>Bowl</th><th>Field</th><th>Total</th></tr>${l.map((e) => `<tr><td><a href="${esc(ctx.playerHref(e.id))}">${esc(ctx.nameOf(e.id))}</a></td><td>${e.a.mat}</td><td>${e.a.mvp.bat}</td><td>${e.a.mvp.bowl}</td><td>${e.a.mvp.fld}</td><td><b>${e.a.mvp.total}</b></td></tr>`).join("") || '<tr><td colspan="6" class="empty">No data yet</td></tr>'}</table></div>`;
      }
      const parts = PS.bestPartnerships(ms, 5);
      slot.innerHTML = `<div class="filters">${fmtTabs(fmt, "tf")}</div>
        <div class="stats">${tile(T.played, "Matches")}${tile(T.won, "Won")}${tile(T.chased, "Won chasing")}${tile(T.defended, "Won defending")}</div>
        ${parts.length ? `<h3 class="sui-h">Best partnerships</h3><div class="box"><table>${parts.map((p) => `<tr><td>${esc(ctx.nameOf(p.a))} &amp; ${esc(ctx.nameOf(p.b))}<div class="sub">vs ${esc(p.opp)} &middot; ${esc(U.fmtDate(p.date))}</div></td><td><b>${p.runs}</b> (${p.balls})</td></tr>`).join("")}</table></div>` : ""}
        <div class="filters" style="margin-top:18px">${[["bat", "Batting"], ["bowl", "Bowling"], ["fld", "Fielding"], ["mvp", "MVP"]].map((t) => `<button class="fchip ${tab === t[0] ? "on" : ""}" data-tt="${t[0]}">${t[1]}</button>`).join("")}</div>${body}`;
      slot.querySelectorAll("[data-tf]").forEach((x) => (x.onclick = () => { fmt = x.dataset.tf; draw(); }));
      slot.querySelectorAll("[data-tt]").forEach((x) => (x.onclick = () => { tab = x.dataset.tt; draw(); }));
      const p = slot.querySelector("#pts"); if (p) p.onclick = pointsModal;
    };
    draw();
  }

  function pointsModal() {
    const o = document.createElement("div"); o.className = "modal";
    o.innerHTML = `<div class="sheet"><h3>MVP points system</h3><div class="sui-rules">
      <b>Batting (each innings)</b><ul><li>Every 10 runs: 1 point (needs 10+ runs)</li><li>50 or more: +1</li><li>100 or more: +1</li><li>Strike rate 130+ (with 10+ runs): +1</li></ul>
      <b>Bowling (each match)</b><ul><li>Each wicket: 2 points</li><li>3 wickets: +1</li><li>5 wickets: +1</li></ul>
      <b>Fielding</b><ul><li>Catch, stumping or run out: 1 point each</li></ul></div><button class="x">Close</button></div>`;
    o.querySelector(".x").onclick = () => o.remove(); o.onclick = (e) => { if (e.target === o) o.remove(); };
    document.body.appendChild(o);
  }

  return { player, team };
})();
