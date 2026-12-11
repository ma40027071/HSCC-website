/* HSCC: the club's ball-by-ball scoring app. Works on a phone. Needs a signed-in admin. */
const { $, esc } = U;
const TEAM = HSCC_CONFIG.club.teamName;
let ROSTER = [], M = null, hist = [], mod = null, busy = false;

const nameOf = id => (ROSTER.find(p => p.id === id) || { name: "Player" }).name;
const opt = ids => ids.map(id => ({ id, label: nameOf(id) }));

/* Keep the in-progress match on the phone so a refresh or dropped signal loses nothing. */
const KEY = "hscc_scorer_state";
function store(v) { try { v === null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
function restore() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
function save() { store({ m: M, hist: hist.slice(-40) }); }
async function publish() {
  if (!M || M.status !== "live") return;
  let ok = true; try { await DB.live.set(E.pub(M, nameOf)); } catch (e) { ok = false; }
  const el = $("#sync"); if (el) el.textContent = ok ? (DB.demo ? "Demo mode (this browser only)" : "Live: synced") : "Offline: will retry on the next ball";
}

/* ---------- bottom sheet picker ---------- */
function pick(title, items, cancel = true) {
  return new Promise(res => {
    const o = document.createElement("div"); o.className = "modal";
    o.innerHTML = '<div class="sheet"><h3></h3><div class="opts"></div></div>';
    o.querySelector("h3").textContent = title;
    const box = o.querySelector(".opts");
    items.forEach(it => { const b = document.createElement("button"); b.textContent = it.label; b.onclick = () => { o.remove(); res(it.id); }; box.appendChild(b); });
    if (cancel) { const x = document.createElement("button"); x.className = "x"; x.textContent = "Cancel"; x.onclick = () => { o.remove(); res(null); }; o.firstChild.appendChild(x); }
    document.body.appendChild(o);
  });
}

/* ---------- sign in ---------- */
function loginScreen() {
  $("#app").innerHTML = `<div class="top"><h1>HS<em>CC</em> Scorer</h1></div><div class="card"><label>Email</label><input id="em" type="email" autocomplete="username">
    <label>Password</label><input id="pw" type="password" autocomplete="current-password"><button class="btn" id="go">Sign in</button><div class="msg" id="lm"></div></div>`;
  const go = async () => { try { await DB.signIn($("#em").value.trim(), $("#pw").value); start(); } catch (e) { $("#lm").textContent = e.message || "Sign in failed"; } };
  $("#go").onclick = go; $("#pw").onkeydown = e => { if (e.key === "Enter") go(); };
}

/* ---------- new match ---------- */
function setup() {
  const sel = new Set(ROSTER.slice(0, 11).map(p => p.id));
  $("#app").innerHTML = `<div class="top"><h1>New <em>match</em></h1><span class="sub">${DB.demo ? "Demo mode" : "Live sync on"}</span></div>
  <div class="card"><label>Opponent</label><input id="opp" placeholder="Team name">
  <label>Venue</label><input id="ven" placeholder="Ground name">
  <div class="cols"><div><label>Date</label><input id="dt" type="date" value="${U.today()}"></div><div><label>Overs</label><input id="ov" type="number" inputmode="numeric" value="20" min="1" max="50"></div></div>
  <label>Format</label><select id="fm">${["T10", "T20", "Club", "ODI", "Test"].map(f => `<option${f === "Club" ? " selected" : ""}>${f}</option>`).join("")}</select>
  <label>Who bats first?</label><select id="bf"><option value="1">${esc(TEAM)} bats first</option><option value="0">Opponent bats first</option></select>
  <label>Playing XI (tap to select)</label><div class="chips" id="xi" style="display:flex;flex-wrap:wrap;gap:6px"></div>
  <label>Live video link (optional)</label><input id="lv" placeholder="https://youtube.com/live/...">
  <button class="btn" id="st">Start match</button><div class="msg" id="err"></div></div>`;
  if (!ROSTER.length) $("#err").textContent = "No players yet. Add players in the admin panel first.";
  const draw = () => { const box = $("#xi"); box.innerHTML = ""; ROSTER.forEach(p => { const b = document.createElement("button"); b.className = "sel" + (sel.has(p.id) ? " on" : ""); b.textContent = p.name; b.onclick = () => { sel.has(p.id) ? sel.delete(p.id) : sel.add(p.id); draw(); }; box.appendChild(b); }); };
  draw();
  $("#st").onclick = async () => {
    const opp = $("#opp").value.trim(), overs = parseInt($("#ov").value, 10);
    if (!opp) return $("#err").textContent = "Enter opponent name";
    if (!(overs >= 1)) return $("#err").textContent = "Enter overs";
    if (sel.size < 3) return $("#err").textContent = "Select at least 3 players";
    const bf = $("#bf").value === "1", lv = $("#lv").value.trim();
    M = { id: U.uid(), format: $("#fm").value, date: $("#dt").value || U.today(), opp, venue: $("#ven").value.trim(), overs, xi: ROSTER.filter(p => sel.has(p.id)).map(p => p.id),
      liveUrl: U.safeUrl(lv), status: "live", cur: 0, innings: [E.newInnings(bf ? "us" : "opp"), E.newInnings(bf ? "opp" : "us")] };
    hist = []; await ensure(); save(); publish(); render();
  };
}

/* ---------- make sure the right people are on the field ---------- */
async function ensure() {
  const inn = M.innings[M.cur]; if (inn.done) return;
  if (inn.side === "us") {
    if (!inn.striker && !inn.non && inn.order.length === 0) {
      const s = await pick("Opening batter (on strike)", opt(M.xi), false);
      const n = await pick("Opening batter (non-striker)", opt(M.xi.filter(id => id !== s)), false);
      inn.striker = s; inn.non = n; inn.order = [s, n];
    }
  } else if (!inn.bowler) {
    inn.bowler = await pick(inn.lastBowler ? "Next over: who bowls?" : "Who bowls the first over?", opt(M.xi.filter(id => id !== inn.lastBowler)), false);
  }
}

/* ---------- scoring actions ---------- */
function snapshot() { hist.push(JSON.stringify(M)); if (hist.length > 60) hist.shift(); }
async function afterBall() { await ensure(); save(); publish(); render(); }

async function runBtn(n) {
  if (busy) return; busy = true;
  try {
    snapshot();
    const b = { bat: 0, ex: mod, exn: 0, wk: null };
    if (mod === "wd" || mod === "b" || mod === "lb") b.exn = n; else b.bat = n;
    mod = null; E.commit(M, b); await afterBall();
  } finally { busy = false; }
}

async function wicketBtn() {
  if (busy) return; busy = true;
  try {
    const inn = M.innings[M.cur], us = inn.side === "us";
    let kinds = ["Bowled", "Caught", "LBW", "Run out", "Stumped", "Hit wicket"];
    if (mod === "nb" || mod === "b" || mod === "lb") kinds = ["Run out"]; else if (mod === "wd") kinds = ["Stumped", "Run out", "Hit wicket"];
    if (E.freeHit(inn)) kinds = ["Run out"]; /* free hit: only run out */
    const kind = await pick("How out?", kinds.map(k => ({ id: k, label: k })));
    if (!kind) return;
    let who = null, runs = 0;
    if (us) {
      who = inn.striker;
      if (kind === "Run out" && inn.non) { who = await pick("Who is out?", opt([inn.striker, inn.non])); if (!who) return; }
    }
    if (kind === "Run out") { const r = await pick("Runs completed?", [0, 1, 2, 3].map(x => ({ id: String(x), label: String(x) }))); if (r === null) return; runs = +r; }
    let by = null;
    if (!us && (kind === "Caught" || kind === "Stumped" || kind === "Run out")) {
      const q = { Caught: "Who took the catch?", Stumped: "Who stumped?", "Run out": "Who made the run out?" }[kind];
      const r = await pick(q, [...opt(M.xi), { id: "-", label: "Not sure / skip" }], false); by = r === "-" ? null : r;
    }
    let newBat = null;
    if (us) {
      const left = M.xi.filter(id => !inn.order.includes(id));
      if (left.length && E.summ(inn).wkts + 1 < E.maxWk(M, inn)) newBat = await pick("New batter", opt(left), false);
    }
    snapshot();
    const b = { bat: 0, ex: mod, exn: 0, wk: { kind, who, by }, newBat };
    if (mod === "wd" || mod === "b" || mod === "lb") b.exn = runs; else b.bat = runs;
    mod = null; E.commit(M, b); await afterBall();
  } finally { busy = false; }
}

function undo() { if (!hist.length) return; M = JSON.parse(hist.pop()); mod = null; save(); publish(); render(); }
function swapStrike() { const inn = M.innings[M.cur]; if (inn.side !== "us" || !inn.non) return; snapshot(); const t = inn.striker; inn.striker = inn.non; inn.non = t; save(); publish(); render(); }
async function changeBowler() { const inn = M.innings[M.cur]; if (inn.side !== "opp") return; const id = await pick("Change bowler", opt(M.xi.filter(x => x !== inn.bowler))); if (!id) return; snapshot(); inn.bowler = id; save(); publish(); render(); }
async function endInnings() { if (await pick("End this innings now?", [{ id: "y", label: "Yes, end innings" }]) !== "y") return; snapshot(); const inn = M.innings[M.cur]; inn.done = true; inn.why = "Innings closed"; save(); publish(); render(); }
async function nextInnings() { M.cur = 1; await ensure(); save(); publish(); render(); }

async function finishMatch() {
  const btn = $("#fin"); if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
  const row = E.toRow(M), res = E.result(M);
  try { await DB.matches.save(row); await DB.live.clear(); store(null); }
  catch (e) { if (btn) { btn.disabled = false; btn.textContent = "Save failed. Tap to retry"; } $("#sync").textContent = e.message || "Could not save"; return; }
  $("#app").innerHTML = `<div class="card"><div class="bigtxt ${res.out}">${esc(res.text)}</div><p class="sub">${esc(TEAM)} vs ${esc(M.opp)}</p>
    ${summaryHtml()}<p class="msg">Match saved. Scorecard and player stats are now on the website.</p>
    <button class="btn" id="nw">New match</button><a href="../#matches" class="btn alt" style="display:block;text-align:center;color:var(--text)">View website</a></div>`;
  $("#nw").onclick = () => { M = null; hist = []; setup(); };
}
/* Short match summary shown after saving: fall of wickets, partnerships, top performers */
function summaryHtml() {
  try {
    const p = E.pub(M, nameOf), us = p.innings.find(i => i.side === "us"), opp = p.innings.find(i => i.side === "opp");
    const fow = f => f.map(x => `${x.score}-${x.wk} (${x.who ? esc(x.who) + ", " : ""}${E.ov(x.legal)} ov)`).join(" &middot; ") || "None";
    const best = [...p.card.bat].sort((a, b) => b.r - a.r)[0], bowl = [...p.card.bowl].sort((a, b) => b.w - a.w || a.r - b.r)[0];
    const part = [...p.part].sort((a, b) => b.runs - a.runs)[0];
    return `<div class="sub" style="text-align:left;margin:10px 0"><b>${esc(TEAM)}</b> ${us.runs}/${us.wkts} &middot; <b>${esc(M.opp)}</b> ${opp.runs}/${opp.wkts}<br>
      Top bat: ${best ? esc(best.name) + " " + best.r + " (" + best.b + ")" : "-"}<br>Top bowler: ${bowl ? esc(bowl.name) + " " + bowl.w + "/" + bowl.r : "-"}<br>
      Best partnership: ${part ? esc(part.a) + " & " + esc(part.b) + " " + part.runs + " (" + part.balls + ")" : "-"}<br>Fall of wickets (${esc(TEAM)}): ${fow(us.fow)}</div>`;
  } catch (e) { return ""; }
}
async function abandon() { if (await pick("Discard this match? Nothing will be saved.", [{ id: "y", label: "Yes, discard" }]) !== "y") return; try { await DB.live.clear(); } catch (e) {} store(null); M = null; hist = []; setup(); }

/* ---------- scoring screen ---------- */
function render() {
  const inn = M.innings[M.cur], s = E.summ(inn), us = inn.side === "us";
  const crr = s.legal ? (s.runs / (s.legal / 6)).toFixed(2) : "0.00";
  let need = "";
  if (M.cur === 1) {
    const t = E.target(M), left = M.overs * 6 - s.legal, nd = Math.max(0, t - s.runs);
    need = `<div class="need">Target ${t}. Need ${nd} from ${left} balls${left > 0 ? " (RRR " + (nd / (left / 6)).toFixed(2) + ")" : ""}</div>`;
  }
  const lines = us
    ? [inn.striker, inn.non].filter(Boolean).map(id => { const b = s.bat[id]; return `<div class="srow ${id === inn.striker ? "st" : ""}"><b>${esc(nameOf(id))}</b><span>${b.r} (${b.b})</span></div>`; }).join("")
    : (inn.bowler ? (() => { const w = s.bowl[inn.bowler] || { legal: 0, r: 0, w: 0 }; return `<div class="srow"><b>${esc(nameOf(inn.bowler))}</b><span>${E.ov(w.legal)} ov, ${w.r} runs, ${w.w} wkts</span></div>`; })() : "");
  const chips = E.overBalls(inn).map(b => { const c = b.wk ? "w" : (b.bat === 4 && !b.ex) ? "f" : (b.bat === 6 && !b.ex) ? "s" : (b.ex ? "x" : ""); return `<div class="ball ${c}">${esc(E.label(b))}</div>`; }).join("");
  const head = `<div class="top"><h1>${esc(TEAM)} <em>v</em> ${esc(M.opp)}</h1><span class="pill">LIVE</span></div>`;
  let body;
  if (inn.done) {
    if (M.cur === 0) body = `<div class="card"><div class="bigtxt">Innings over</div><p class="sub">${esc(inn.why)}. ${s.runs}/${s.wkts} in ${E.ov(s.legal)} overs.</p><p class="sub">Target: ${s.runs + 1}</p><button class="btn" id="nx">Start 2nd innings</button><button class="btn alt sm" id="ud">Undo last ball</button></div>`;
    else { const r = E.result(M); body = `<div class="card"><div class="bigtxt ${r.out}">${esc(r.text)}</div><p class="sub">${esc(inn.why)}. ${s.runs}/${s.wkts} in ${E.ov(s.legal)} overs.</p><button class="btn" id="fin">Save match and publish</button><button class="btn alt sm" id="ud">Undo last ball</button></div>`; }
  } else {
    const m = k => `class="mod ${mod === k ? "on" : ""}"`;
    body = `<div class="pad">${[0, 1, 2, 3].map(n => `<button data-r="${n}">${n}</button>`).join("")}
      <button data-r="4" class="r4">4</button><button data-r="5">5</button><button data-r="6" class="r6">6</button><button class="wk" id="wk">OUT</button>
      <button ${m("wd")} data-m="wd">Wd</button><button ${m("nb")} data-m="nb">Nb</button><button ${m("b")} data-m="b">Bye</button><button ${m("lb")} data-m="lb">LB</button></div>
      <div class="msg">${mod ? "Selected: " + ({ wd: "Wide", nb: "No ball", b: "Bye", lb: "Leg bye" })[mod] + ". Now tap the runs." : "Tap runs for each ball. For extras, tap the extra type first."}</div>
      <div class="mini3"><button id="ud">Undo</button><button id="sw">${us ? "Swap strike" : "Change bowler"}</button><button id="ei">End innings</button></div>`;
  }
  $("#app").innerHTML = head + `<div class="card">
    <div class="sub">${us ? esc(TEAM) : esc(M.opp)} batting &middot; innings ${M.cur + 1}</div>
    <div class="score"><b>${s.runs}/${s.wkts}</b><span>${E.ov(s.legal)} / ${M.overs} ov &middot; CRR ${crr}</span></div>${need}${!inn.done && E.freeHit(inn) ? '<div class="need" style="color:var(--acc)">FREE HIT: only run out is possible</div>' : ""}
    <div style="margin-top:10px">${lines}</div><div class="over">${chips}</div></div>` + body +
    `<div class="mini3" style="grid-template-columns:1fr"><button id="ab">Discard match</button></div><div class="sub" id="sync" style="margin-top:12px;text-align:center">${DB.demo ? "Demo mode (this browser only)" : "Live sync on"}</div>`;
  document.querySelectorAll("[data-r]").forEach(b => b.onclick = () => runBtn(+b.dataset.r));
  document.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { mod = mod === b.dataset.m ? null : b.dataset.m; render(); });
  const on = (id, f) => { const e = $("#" + id); if (e) e.onclick = f; };
  on("wk", wicketBtn); on("ud", undo); on("sw", us ? swapStrike : changeBowler); on("ei", endInnings); on("nx", nextInnings); on("fin", finishMatch); on("ab", abandon);
}

/* ---------- start ---------- */
async function start() {
  try { ROSTER = (await DB.players.list()).filter(p => p.active !== false); } catch (e) { $("#app").innerHTML = `<div class="empty">Could not load players.<br><span class="sub">${esc(e.message || e)}</span></div>`; return; }
  const saved = restore();
  if (saved && saved.m && saved.m.status === "live") {
    M = saved.m; hist = saved.hist || [];
    saved.m.xi.forEach(id => { if (!ROSTER.some(p => p.id === id)) ROSTER.push({ id, name: "Player" }); });
    await ensure(); save(); publish(); render();
  } else setup();
}
(async function init() {
  $("#demoBar").hidden = !DB.demo;
  try { (await DB.user()) ? start() : loginScreen(); } catch (e) { loginScreen(); }
})();
