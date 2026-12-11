/* Public website: players, profiles, matches, stats, nets and live score. */
const { $, esc } = U;
const CLUB = HSCC_CONFIG.club;
let S = { players: [], matches: [], nets: [], videos: [], stats: null };
let LIVE = null,
  curTab = "home";
const pf = { q: "", role: "All" }; // players page filters

const P = (id) => S.players.find((p) => p.id === id);
const pname = (id) => (P(id) || { name: "Unknown player" }).name;
const imgSrc = (u) =>
  /^https:\/\//.test(u || "") || /^data:image\//.test(u || "") ? u : "";
const cap = (p) =>
  p.is_captain
    ? '<span class="tag">C</span>'
    : p.is_vc
      ? '<span class="tag" style="background:var(--acc2)">VC</span>'
      : "";

/* ---------- small building blocks ---------- */
function avatar(p) {
  const ini = p.name
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const src = imgSrc(p.photo_url);
  return `<div class="ph"><span class="ini">${esc(ini)}</span>${p.jersey != null ? `<span class="no">${esc(p.jersey)}</span>` : ""}${src ? `<img src="${esc(src)}" alt="${esc(p.name)}" loading="lazy" onerror="this.remove()">` : ""}</div>`;
}
function pcard(p) {
  const s = S.stats.by[p.id] || {};
  return `<a class="pcard" href="#player-${esc(p.id)}">${avatar(p)}<div class="in"><h3>${esc(p.name)}${cap(p)}</h3>
    <small>${esc(p.role)}</small><small>${esc(U.batText(p))}</small><small>${esc(U.bowlText(p))}</small>
    <div class="mini"><div><b>${s.runs || 0}</b>runs</div><div><b>${s.wk || 0}</b>wkts</div><div><b>${s.m || 0}</b>mat</div></div></div></a>`;
}
function mcard(m) {
  const t = CLUB.teamName;
  return `<a class="mcard" href="#match-${esc(m.id)}"><div class="mrow"><div><div class="mt">vs ${esc(m.opp)}</div>
    <div class="sub">${U.fmtDate(m.date)}${m.venue ? " &middot; " + esc(m.venue) : ""}</div></div><span class="badge ${m.out}">${m.out}</span></div>
    <div class="mrow" style="margin-top:10px"><div class="sub">${esc(t)} ${m.ourRuns}/${m.ourWkts} (${esc(m.ourOvers)}) &nbsp;|&nbsp; ${esc(m.opp)} ${m.oppScore.runs}/${m.oppScore.wkts} (${esc(m.oppScore.overs)})</div>
    <div class="res ${m.out}">${esc(m.result)}</div></div></a>`;
}
function leaderTable(title, key, fmt, unit) {
  const rows = S.players
    .map((p) => ({ p, s: S.stats.by[p.id] }))
    .filter((x) => x.s && x.s[key] > 0)
    .sort((a, b) => b.s[key] - a.s[key])
    .slice(0, 5);
  return `<div><h3 style="font-size:20px;margin-bottom:8px">${title}</h3><div class="box"><table><tr><th>Player</th><th>${unit}</th></tr>${
    rows
      .map(
        (r) =>
          `<tr><td><a href="#player-${esc(r.p.id)}">${esc(r.p.name)}</a></td><td><b>${esc(fmt(r.s))}</b></td></tr>`,
      )
      .join("") || '<tr><td colspan="2" class="empty">No data yet</td></tr>'
  }</table></div></div>`;
}
function netCard(n) {
  const d = new Date(n.day + "T00:00:00");
  const time = [U.fmtTime(n.start_time), U.fmtTime(n.end_time)]
    .filter(Boolean)
    .join(" to ");
  return `<div class="ncard"><div class="d"><b>${d.getDate()}</b><span>${d.toLocaleDateString("en-IN", { month: "short" })}</span></div>
    <div><h3>${esc(n.focus || "Nets session")}</h3><div class="sub">${esc(U.fmtDay(n.day))}${time ? " &middot; " + esc(time) : ""}${n.place ? " &middot; " + esc(n.place) : ""}</div>
    ${n.notes ? `<p style="margin-top:6px;color:var(--mute);font-size:14px">${esc(n.notes)}</p>` : ""}</div></div>`;
}
function videoCard(v) {
  const id = U.ytId(v.url),
    url = U.safeUrl(v.url);
  let media;
  if (id)
    media = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}" title="${esc(v.title)}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  else if (v.kind === "file" && url)
    media = `<video controls preload="metadata" src="${esc(url)}"></video>`;
  else
    media = `<a class="vlink" href="${esc(url)}" target="_blank" rel="noopener">Open video</a>`;
  const sess = S.nets.find((n) => n.id === v.session_id);
  return `<div class="vcard"><div class="fr">${media}</div><div class="t"><b>${esc(v.title)}</b><span class="sub">${sess ? U.fmtDay(sess.day) + (sess.focus ? " &middot; " + esc(sess.focus) : "") : U.fmtDate((v.created_at || "").slice(0, 10))}</span></div></div>`;
}
function upcomingNets() {
  return S.nets
    .filter((n) => n.day >= U.today())
    .sort((a, b) => a.day.localeCompare(b.day));
}
function pastNets() {
  return S.nets
    .filter((n) => n.day < U.today())
    .sort((a, b) => b.day.localeCompare(a.day));
}

/* ---------- views ---------- */
function home() {
  const ms = S.stats.matches,
    w = ms.filter((m) => m.out === "W").length,
    l = ms.filter((m) => m.out === "L").length;
  const active = S.players.filter((p) => p.active !== false);
  const next = upcomingNets().slice(0, 2);
  return `<section class="hero"><h1><span class="hit">Hit</span> <em>Squad</em><br>Cricket Club</h1><p>${esc(CLUB.tagline)}</p></section>
  <div id="liveSlot"></div>
  <div class="stats"><div class="stat"><b>${ms.length}</b><span>Played</span></div><div class="stat"><b style="color:var(--win)">${w}</b><span>Won</span></div>
  <div class="stat"><b style="color:var(--loss)">${l}</b><span>Lost</span></div><div class="stat"><b>${active.length}</b><span>Players</span></div></div>
  <h2>Recent matches</h2>${ms.slice(0, 3).map(mcard).join("") || '<div class="empty">No matches yet</div>'}
  <a class="back" href="#matches">All matches &rarr;</a>
  ${next.length ? `<h2>Next nets</h2>${next.map(netCard).join("")}<a class="back" href="#nets">All sessions and videos &rarr;</a>` : ""}
  <h2>Top performers</h2><div class="two">${leaderTable("Most runs", "runs", (s) => s.runs, "Runs")}${leaderTable("Most wickets", "wk", (s) => s.wk, "Wkts")}</div>
  <h2>The squad</h2><div class="grid">${active.slice(0, 6).map(pcard).join("")}</div><a class="back" href="#players">Full squad &rarr;</a>`;
}

function players() {
  const roles = ["All", ...U.ROLES];
  return `<h2>The squad</h2>
  <div class="filters">${roles.map((r) => `<button class="fchip ${pf.role === r ? "on" : ""}" data-role="${esc(r)}">${esc(r === "All" ? "All" : r + "s")}</button>`).join("")}</div>
  <input class="search" id="q" placeholder="Search player" value="${esc(pf.q)}" style="margin-bottom:14px">
  <div class="grid" id="pgrid"></div>`;
}
function paintPlayers() {
  const q = pf.q.trim().toLowerCase();
  const list = S.players.filter(
    (p) =>
      p.active !== false &&
      (pf.role === "All" || p.role === pf.role) &&
      (!q || p.name.toLowerCase().includes(q)),
  );
  $("#pgrid").innerHTML =
    list.map(pcard).join("") || '<div class="empty">No players found</div>';
}
function bindPlayers() {
  paintPlayers();
  $("#q").oninput = (e) => {
    pf.q = e.target.value;
    paintPlayers();
  };
  document.querySelectorAll("[data-role]").forEach(
    (b) =>
      (b.onclick = () => {
        pf.role = b.dataset.role;
        document
          .querySelectorAll("[data-role]")
          .forEach((x) => x.classList.toggle("on", x === b));
        paintPlayers();
      }),
  );
}

function player(id) {
  const p = P(id);
  if (!p) return notFound();
  const s = S.stats.by[id],
    kv = (a, b) => `<div><b>${esc(a)}</b><span>${esc(b)}</span></div>`;
  const stumps = U.safeUrl(p.stumps_url),
    ch = U.safeUrl(p.cricheroes_url);
  const log = s.log
    .map(
      (
        r,
      ) => `<tr><td><a href="#match-${esc(r.m.id)}">vs ${esc(r.m.opp)}</a><div class="sub">${U.fmtDate(r.m.date)}</div></td>
    <td>${r.bat ? `${r.bat[1]}${r.bat[5] ? "" : "*"} (${r.bat[2]})` : "-"}</td><td>${r.bowl.length ? r.bowl.map((b) => `${b[3]}/${b[2]}`).join(", ") : "-"}</td><td class="${r.m.out}">${r.m.out}</td></tr>`,
    )
    .join("");
  return `<a class="back" href="#players">&larr; Squad</a>
  <div class="profile"><div>${avatar(p)}</div><div>
    <h1>${esc(p.name)}</h1>
    <div class="chips"><span class="chip hl">${esc(p.role)}</span>${p.jersey != null ? `<span class="chip">#${esc(p.jersey)}</span>` : ""}${p.is_captain ? '<span class="chip hl">Captain</span>' : ""}${p.is_vc ? '<span class="chip hl">Vice captain</span>' : ""}
      <span class="chip">Bat: ${esc(p.bat_hand || "-")}-hand</span><span class="chip">Bowl: ${esc(U.bowlText(p))}</span></div>
    ${p.bio ? `<p style="color:var(--mute)">${esc(p.bio)}</p>` : ""}
    ${stumps || ch ? `<div class="links">${stumps ? `<a class="lbtn" href="${esc(stumps)}" target="_blank" rel="noopener">Stumps profile</a>` : ""}${ch ? `<a class="lbtn" href="${esc(ch)}" target="_blank" rel="noopener">CricHeroes profile</a>` : ""}</div>` : ""}
    <div id="pstats"></div>
  </div></div>`;
}

function matches() {
  return `<h2>Matches</h2>${S.stats.matches.map(mcard).join("") || '<div class="empty">No matches yet</div>'}`;
}
function match(id) {
  const m = S.stats.matches.find((x) => x.id === id);
  if (!m) return notFound();
  const bat = m.bat
    .map(
      (r) =>
        `<tr><td><a href="#player-${esc(r[0])}">${esc(pname(r[0]))}</a><div class="sub">${r[5] ? "out" : "not out"}</div></td><td><b>${r[1]}${r[5] ? "" : "*"}</b></td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[2] ? ((r[1] / r[2]) * 100).toFixed(0) : "-"}</td></tr>`,
    )
    .join("");
  const bowl = m.bowl
    .map(
      (r) =>
        `<tr><td><a href="#player-${esc(r[0])}">${esc(pname(r[0]))}</a></td><td>${r[1]}</td><td>${r[2]}</td><td><b>${r[3]}</b></td><td>${U.balls(r[1]) ? (r[2] / (U.balls(r[1]) / 6)).toFixed(1) : "-"}</td></tr>`,
    )
    .join("");
  return `<a class="back" href="#matches">&larr; Matches</a>
  <div style="margin:14px 0 6px"><span class="badge ${m.out}">${m.out}</span></div>
  <h1 style="font-size:40px;font-weight:800">${esc(CLUB.teamName)} vs ${esc(m.opp)}</h1>
  <div class="sub" style="margin-top:6px">${U.fmtDate(m.date)}${m.venue ? " &middot; " + esc(m.venue) : ""} &middot; ${m.overs} overs</div>
  <div class="box" style="margin-top:16px;padding:14px">
    <div class="bigline"><span>${esc(CLUB.teamName)}</span><b>${m.ourRuns}/${m.ourWkts} <span class="sub">(${esc(m.ourOvers)} ov)</span></b></div>
    <div class="bigline"><span>${esc(m.opp)}</span><b>${m.oppScore.runs}/${m.oppScore.wkts} <span class="sub">(${esc(m.oppScore.overs)} ov)</span></b></div>
    <div class="res ${m.out}" style="margin-top:6px">${esc(m.result)}</div></div>
  ${topPerf(m)}
  <h2>Batting</h2><div class="box"><table><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr>${bat}<tr><td class="sub">Extras</td><td colspan="5"><b>${m.extras || 0}</b></td></tr></table></div>
  <h2>Bowling</h2><div class="box"><table><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th><th>Eco</th></tr>${bowl}</table></div>`;
}

function topPerf(m) {
  const tb = [...m.bat].sort((a, b) => b[1] - a[1]).slice(0, 2).filter((r) => r[1] > 0);
  const tw = [...m.bowl].sort((a, b) => b[3] - a[3] || a[2] - b[2]).slice(0, 2).filter((r) => r[3] > 0);
  if (!tb.length && !tw.length) return "";
  return `<h2>Top performers</h2><div class="two"><div class="box lv-tp">${tb.map((r) => `<div class="lv-line"><a href="#player-${esc(r[0])}">${esc(pname(r[0]))}</a> <b>${r[1]}${r[5] ? "" : "*"}</b> (${r[2]})</div>`).join("")}</div>
    <div class="box lv-tp">${tw.map((r) => `<div class="lv-line"><a href="#player-${esc(r[0])}">${esc(pname(r[0]))}</a> <b>${r[3]}/${r[2]}</b> (${r[1]} ov)</div>`).join("")}</div></div>`;
}

function leaders() {
  return `<h2>Team stats</h2><div id="tstats"></div>`;
}

function nets() {
  const up = upcomingNets(),
    past = pastNets().slice(0, 8);
  return `<h2>Morning nets</h2>${up.map(netCard).join("") || '<div class="empty">No upcoming sessions posted yet.</div>'}
  <h2>Videos</h2><div class="vgrid">${S.videos.map(videoCard).join("") || '<div class="empty" style="grid-column:1/-1">No videos yet.</div>'}</div>
  ${past.length ? `<h2>Past sessions</h2>${past.map(netCard).join("")}` : ""}`;
}

function notFound() {
  return `<div class="empty" style="margin-top:60px">Page not found. <a class="back" href="#home">Go home</a></div>`;
}

/* ---------- live score ---------- */
function bl(l) {
  const c = l === "W" ? "w" : l === "4" ? "f" : l === "6" ? "s" : "";
  return `<div class="bl ${c}">${esc(l)}</div>`;
}
let liveTab = "live";
const ovTxt = (n) => Math.floor(n / 6) + "." + (n % 6);
function liveBody(p, banner) {
  const i = p.innings[p.cur],
    other = p.innings[0],
    name = (x) => (x === "us" ? CLUB.teamName : p.opp);
  const crr = i.legal ? (i.runs / (i.legal / 6)).toFixed(2) : "0.00";
  if (banner)
    return `<a class="lbanner" href="#live"><span class="pill">LIVE</span> <b>${esc(CLUB.teamName)} vs ${esc(p.opp)}</b><div class="sub">${esc(name(i.side))} ${i.runs}/${i.wkts} (${ovTxt(i.legal)} ov)</div></a>`;
  const v = U.safeUrl(p.liveUrl);
  const tabs = [["live", "Live"], ["card", "Scorecard"], ["comm", "Commentary"], ["sum", "Summary"]];
  const head = `<div class="lv"><div class="lv-top"><span class="pill">LIVE</span> <span class="sub">${esc(p.venue || "")}</span>
    <h3>${esc(CLUB.teamName)} vs ${esc(p.opp)}</h3></div>
    <div class="lv-tabs">${tabs.map((t) => `<button data-lt="${t[0]}" class="${liveTab === t[0] ? "on" : ""}">${t[1]}</button>`).join("")}</div>`;
  const tail = `${v ? `<a class="vbtn" href="${esc(v)}" target="_blank" rel="noopener">Watch live video</a>` : ""}<div class="sub" style="margin-top:12px">Updates every few seconds</div></div>`;
  let body = "";
  if (liveTab === "card") body = liveCard(p);
  else if (liveTab === "comm") body = liveComm(p, name);
  else if (liveTab === "sum") body = liveSum(p, name);
  else body = liveMain(p, i, other, name, crr);
  return head + body + tail;
}
function liveMain(p, i, other, name, crr) {
  const left = p.overs * 6 - i.legal;
  let need = "";
  if (p.cur === 1 && p.target) {
    const nd = Math.max(0, p.target - i.runs);
    need = `<div class="need">${esc(name(i.side))} need ${nd} from ${left} balls${left > 0 && nd > 0 ? " &middot; RRR " + (nd / (left / 6)).toFixed(2) : ""}</div>`;
  }
  const first = p.cur === 1 ? `<div class="sub">${esc(name(other.side))}: ${other.runs}/${other.wkts} (${ovTxt(other.legal)} ov)</div>` : "";
  const bats = (p.bat || []).length
    ? `<table class="lv-tb"><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr>${p.bat.map((b) => `<tr class="${b.strike ? "st" : ""}"><td>${esc(b.name)}${b.strike ? " *" : ""}</td><td><b>${b.r}</b></td><td>${b.b}</td><td>${b.f ?? 0}</td><td>${b.s ?? 0}</td><td>${b.sr ?? "-"}</td></tr>`).join("")}</table>` : "";
  const bw = p.bowler
    ? `<table class="lv-tb"><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr><tr><td>${esc(p.bowler.name)}</td><td>${esc(p.bowler.o)}</td><td>${p.bowler.r}</td><td><b>${p.bowler.w}</b></td></tr></table>` : "";
  const part = (p.part || []).filter((x) => !x.out).slice(-1)[0];
  const pt = part && p.side === "us" ? `<div class="sub lv-line">Partnership: <b>${part.runs}</b> (${part.balls}) &middot; ${esc(part.a)} &amp; ${esc(part.b)}</div>` : "";
  const fw = p.innings[p.cur].fow || [], lw = fw[fw.length - 1];
  const lastW = lw ? `<div class="sub lv-line">Last wkt: ${lw.who ? esc(lw.who) + " " : ""}${lw.score}-${lw.wk} (${ovTxt(lw.legal)} ov)</div>` : "";
  return `<div class="sc">${i.runs}/${i.wkts} <small>${ovTxt(i.legal)} / ${p.overs} ov &middot; CRR ${crr}</small></div>
    <div class="sub">${esc(name(i.side))} batting</div>${p.freeHit ? '<div class="lv-fh">FREE HIT</div>' : ""}${need}${first}
    ${bats}${bw}${pt}${lastW}<div class="sub lv-line">This over</div><div class="ovr">${(p.over || []).map(bl).join("") || '<span class="sub">New over</span>'}</div>`;
}
function liveCard(p) {
  const c = p.card;
  if (!c) return '<div class="empty">Scorecard will appear soon.</div>';
  const us = p.innings.find((x) => x.side === "us"), opp = p.innings.find((x) => x.side === "opp");
  const bat = c.bat.map((b) => `<tr class="${b.now ? "st" : ""}"><td>${esc(b.name)}<div class="sub">${b.out ? esc(b.out) : b.now ? "batting" : "not out"}</div></td><td><b>${b.r}</b></td><td>${b.b}</td><td>${b.f}</td><td>${b.s}</td><td>${b.sr}</td></tr>`).join("");
  const bowl = c.bowl.map((b) => `<tr><td>${esc(b.name)}</td><td>${b.o}</td><td>${b.r}</td><td><b>${b.w}</b></td><td>${b.eco}</td></tr>`).join("");
  return `<h4 class="lv-h">${esc(CLUB.teamName)} batting &middot; ${us.runs}/${us.wkts} (${ovTxt(us.legal)})</h4>
    <div class="box"><table class="lv-tb"><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr>${bat || '<tr><td colspan="6" class="empty">Not started</td></tr>'}
    <tr><td class="sub">Extras</td><td colspan="5">${c.ex.total} <span class="sub">(wd ${c.ex.wd}, nb ${c.ex.nb}, b ${c.ex.b}, lb ${c.ex.lb})</span></td></tr></table></div>
    ${c.yet.length ? `<div class="sub lv-line">Yet to bat: ${c.yet.map(esc).join(", ")}</div>` : ""}
    <h4 class="lv-h">${esc(CLUB.teamName)} bowling &middot; ${esc(p.opp)} ${opp.runs}/${opp.wkts} (${ovTxt(opp.legal)})</h4>
    <div class="box"><table class="lv-tb"><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th><th>Eco</th></tr>${bowl || '<tr><td colspan="5" class="empty">Not started</td></tr>'}</table></div>`;
}
function liveComm(p, name) {
  const rows = (p.comm || []).map((c) => `<div class="cm ${c.k}"><span class="o">${esc(c.o)}</span><div><b>${esc(c.who)}</b> ${esc(c.t)}<div class="sub">${esc(name(p.innings[c.i].side))} innings</div></div></div>`).join("");
  return rows || '<div class="empty">No balls bowled yet.</div>';
}
function liveSum(p, name) {
  const c = p.card;
  const fow = (inn) => (inn.fow || []).map((f) => `${f.score}-${f.wk} (${f.who ? esc(f.who) + ", " : ""}${ovTxt(f.legal)} ov)`).join(" &middot; ") || "No wickets yet";
  const topBat = c ? [...c.bat].sort((a, b) => b.r - a.r).slice(0, 3).filter((b) => b.r > 0) : [];
  const topBowl = c ? [...c.bowl].sort((a, b) => b.w - a.w || a.r - b.r).slice(0, 3) : [];
  const parts = [...(p.part || [])].sort((a, b) => b.runs - a.runs).slice(0, 3).filter((x) => x.runs > 0);
  const li = (arr, f) => arr.map(f).join("") || '<div class="sub">-</div>';
  return `<h4 class="lv-h">Fall of wickets</h4>${p.innings.map((inn) => `<div class="sub lv-line"><b>${esc(name(inn.side))}:</b> ${fow(inn)}</div>`).join("")}
    <h4 class="lv-h">Partnerships (${esc(CLUB.teamName)})</h4>${li(parts, (x) => `<div class="lv-line">${esc(x.a)} &amp; ${esc(x.b)}: <b>${x.runs}</b> (${x.balls})${x.out ? "" : " *"}</div>`)}
    <h4 class="lv-h">Top batters</h4>${li(topBat, (b) => `<div class="lv-line">${esc(b.name)}: <b>${b.r}</b> (${b.b}) &middot; ${b.f}x4, ${b.s}x6</div>`)}
    <h4 class="lv-h">Top bowlers</h4>${li(topBowl, (b) => `<div class="lv-line">${esc(b.name)}: <b>${b.w}/${b.r}</b> (${b.o} ov)</div>`)}`;
}
function paintLive() {
  const dot = $("#liveDot");
  if (dot) dot.hidden = !LIVE;
  const slot = $("#liveSlot");
  if (!slot) return;
  if (curTab === "live") {
    slot.innerHTML = LIVE
      ? liveBody(LIVE, false)
      : '<div class="empty" style="margin-top:50px">No match is live right now.<br>Check back when Hit Squad is playing.</div>';
    slot.querySelectorAll("[data-lt]").forEach((b) => (b.onclick = () => { liveTab = b.dataset.lt; paintLive(); }));
  } else slot.innerHTML = LIVE ? liveBody(LIVE, true) : "";
}
async function pollLive() {
  let p = null;
  try {
    p = await DB.live.get();
  } catch (e) {}
  if (
    p &&
    (p.status !== "live" ||
      !p.innings ||
      Date.now() - (p.updated || 0) > 6 * 3600 * 1000)
  )
    p = null;
  LIVE = p;
  paintLive();
}

/* ---------- router ---------- */
function route() {
  if (!S.stats) return; // data still loading
  const h = (location.hash || "#home").slice(1);
  const [k, ...rest] = h.split("-"),
    arg = rest.join("-");
  let html,
    tab = k;
  if (k === "player" && arg) {
    html = player(arg);
    tab = "players";
  } else if (k === "match" && arg) {
    html = match(arg);
    tab = "matches";
  } else if (k === "players") html = players();
  else if (k === "matches") html = matches();
  else if (k === "leaders") html = leaders();
  else if (k === "nets") html = nets();
  else if (k === "live") html = '<div id="liveSlot"></div>';
  else {
    html = home();
    tab = "home";
  }
  curTab = tab;
  $("#app").innerHTML = html;
  const CTX = { nameOf: pname, playerHref: (id) => "#player-" + id, matchHref: (id) => "#match-" + id };
  if (k === "players") bindPlayers();
  if (k === "player" && P(arg)) SUI.player($("#pstats"), PS.rowsOf(S.stats.matches).filter((r) => r.pid === arg), CTX);
  if (k === "leaders") SUI.team($("#tstats"), S.stats.matches, CTX);
  document
    .querySelectorAll("#nav a")
    .forEach((a) => a.classList.toggle("on", a.dataset.k === tab));
  paintLive();
  window.scrollTo(0, 0);
}

function footer() {
  const links = [
    ["Stumps", CLUB.stumpsUrl],
    ["CricHeroes", CLUB.cricheroesUrl],
    ["Instagram", CLUB.instagramUrl],
    ["WhatsApp", CLUB.whatsappUrl],
  ]
    .filter((l) => U.safeUrl(l[1]))
    .map(
      (l) =>
        `<a href="${esc(l[1])}" target="_blank" rel="noopener">${l[0]}</a>`,
    )
    .join("");
  $("#foot").innerHTML =
    `${links ? `<div style="margin-bottom:10px">${links}</div>` : ""}${esc(CLUB.name)} &middot; <a href="hscc/">HSCC Scorer</a> &middot; <a href="admin/">Admin</a>`;
}

(async function init() {
  $("#demoBar").hidden = !DB.demo;
  footer();
  window.addEventListener("hashchange", route);
  try {
    const [players, matches, nets, videos] = await Promise.all([
      DB.players.list(),
      DB.matches.list(),
      DB.nets.list(),
      DB.videos.list(),
    ]);
    S = {
      players,
      matches,
      nets,
      videos,
      stats: Stats.build(players, matches),
    };
  } catch (e) {
    $("#app").innerHTML =
      `<div class="empty">Could not load data.<br><span class="sub">${esc(e.message || e)}</span></div>`;
    return;
  }
  route();
  pollLive();
  setInterval(pollLive, 5000);
})();
