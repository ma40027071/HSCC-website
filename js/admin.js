/* Admin panel: manage players, nets sessions, videos and matches. Needs a signed-in user. */
const { $, esc } = U;
let tab = "players";

function toast(msg, err) {
  const t = document.createElement("div"); t.className = "toast" + (err ? " err" : ""); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
}
const opts = (list, sel) => list.map(v => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(v || "-")}</option>`).join("");
const initials = n => n.split(" ").filter(Boolean).map(w => w[0]).join("").slice(0, 2).toUpperCase();
const imgSrc = u => (/^https:\/\//.test(u || "") || /^data:image\//.test(u || "")) ? u : "";

/* ---------- login ---------- */
function loginView() {
  $("#out").hidden = true;
  $("#app").innerHTML = `<div class="card" style="max-width:420px;margin:40px auto"><h2 style="margin-top:0">Admin sign in</h2>
    <label>Email</label><input id="em" type="email" autocomplete="username">
    <label>Password</label><input id="pw" type="password" autocomplete="current-password">
    <button class="btn" id="go">Sign in</button><div class="msg" id="lm"></div></div>`;
  const go = async () => {
    $("#lm").textContent = "";
    try { await DB.signIn($("#em").value.trim(), $("#pw").value); panel(); }
    catch (e) { $("#lm").textContent = e.message || "Sign in failed"; }
  };
  $("#go").onclick = go; $("#pw").onkeydown = e => { if (e.key === "Enter") go(); };
}

/* ---------- shell ---------- */
function panel() {
  $("#out").hidden = false;
  const tabs = [["players", "Players"], ["nets", "Nets"], ["videos", "Videos"], ["matches", "Matches"]];
  $("#app").innerHTML = `<div class="tabs">${tabs.map(t => `<button data-t="${t[0]}" class="${tab === t[0] ? "on" : ""}">${t[1]}</button>`).join("")}</div><div id="body"></div>`;
  document.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { tab = b.dataset.t; panel(); });
  ({ players: playersTab, nets: netsTab, videos: videosTab, matches: matchesTab })[tab]().catch(e => { $("#body").innerHTML = `<div class="empty">${esc(e.message || e)}</div>`; });
}

/* ---------- players ---------- */
async function playersTab(editing) {
  const list = await DB.players.list();
  const body = $("#body");
  if (editing !== undefined) { body.innerHTML = playerForm(editing); bindPlayerForm(editing); return; }
  body.innerHTML = `<button class="btn inline" id="add">+ Add player</button>
    <div class="card" style="margin-top:14px">${list.map(p => `<div class="arow"><div class="av">${imgSrc(p.photo_url) ? `<img src="${esc(imgSrc(p.photo_url))}" alt="">` : esc(initials(p.name))}</div>
      <div class="grow"><b>${esc(p.name)}${p.active ? "" : " (hidden)"}</b><span class="sub">${esc(p.role)} &middot; ${esc(U.batText(p))} &middot; ${esc(U.bowlText(p))}</span></div>
      <div class="acts"><button class="btn alt inline" data-edit="${esc(p.id)}">Edit</button></div></div>`).join("") || '<div class="empty">No players yet</div>'}</div>`;
  $("#add").onclick = () => playersTab(null);
  document.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => playersTab(list.find(p => p.id === b.dataset.edit)));
}
function playerForm(p) {
  const x = p || { role: "Batter", bat_hand: "Right", bowl_arm: "None", bowl_style: "", active: true };
  return `<form class="card" id="pf"><h2 style="margin-top:0">${p ? "Edit" : "Add"} player</h2>
    <label>Name</label><input name="name" required value="${esc(x.name || "")}">
    <div class="cols"><div><label>Jersey no.</label><input name="jersey" type="number" min="0" max="999" value="${x.jersey ?? ""}"></div>
    <div><label>Role</label><select name="role">${opts(U.ROLES, x.role)}</select></div></div>
    <div class="cols"><div><label>Batting hand</label><select name="bat_hand">${opts(U.BAT_HANDS, x.bat_hand)}</select></div>
    <div><label>Bowling arm</label><select name="bowl_arm">${opts(U.BOWL_ARMS, x.bowl_arm)}</select></div></div>
    <label>Bowling style</label><select name="bowl_style">${opts(["", ...U.BOWL_STYLES], x.bowl_style)}</select>
    <label>Photo ${x.photo_url ? "(leave empty to keep current)" : ""}</label><input name="photo" type="file" accept="image/*">
    <label>Short bio</label><textarea name="bio">${esc(x.bio || "")}</textarea>
    <label>Stumps profile link</label><input name="stumps_url" placeholder="https://..." value="${esc(x.stumps_url || "")}">
    <label>CricHeroes profile link</label><input name="cricheroes_url" placeholder="https://..." value="${esc(x.cricheroes_url || "")}">
    <label class="cb"><input type="checkbox" name="is_captain" ${x.is_captain ? "checked" : ""}> Captain</label>
    <label class="cb"><input type="checkbox" name="is_vc" ${x.is_vc ? "checked" : ""}> Vice captain</label>
    <label class="cb"><input type="checkbox" name="active" ${x.active !== false ? "checked" : ""}> Show on website (untick to hide)</label>
    <button class="btn" type="submit">Save player</button><button class="btn alt sm" type="button" id="cancel">Cancel</button>
    ${p ? '<button class="btn danger sm" type="button" id="del">Delete player</button>' : ""}</form>`;
}
function bindPlayerForm(p) {
  const f = $("#pf");
  $("#cancel").onclick = () => playersTab();
  const del = $("#del");
  if (del) del.onclick = async () => {
    if (!confirm("Delete this player? Their name will show as Unknown in old scorecards. Hiding is safer.")) return;
    try { await DB.players.remove(p.id); toast("Deleted"); playersTab(); } catch (e) { toast(e.message, true); }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(f), btn = f.querySelector("[type=submit]");
    const link = k => { const v = (fd.get(k) || "").trim(); if (v && !U.safeUrl(v)) throw new Error("Links must start with https://"); return v; };
    btn.disabled = true; btn.textContent = "Saving...";
    try {
      const jersey = fd.get("jersey");
      const body = { name: fd.get("name").trim(), jersey: jersey === "" ? null : +jersey, role: fd.get("role"), bat_hand: fd.get("bat_hand"),
        bowl_arm: fd.get("bowl_arm"), bowl_style: fd.get("bowl_arm") === "None" ? "" : fd.get("bowl_style"), bio: fd.get("bio").trim(),
        stumps_url: link("stumps_url"), cricheroes_url: link("cricheroes_url"),
        is_captain: fd.get("is_captain") === "on", is_vc: fd.get("is_vc") === "on", active: fd.get("active") === "on" };
      const file = fd.get("photo");
      if (file && file.size) { const blob = await U.resizeImage(file, 480); body.photo_url = await DB.upload("photos", blob, U.uid() + ".jpg"); }
      if (p) body.id = p.id;
      await DB.players.save(body);
      toast("Player saved"); playersTab();
    } catch (err) { toast(err.message || "Could not save", true); btn.disabled = false; btn.textContent = "Save player"; }
  };
}

/* ---------- nets sessions ---------- */
async function netsTab() {
  const list = (await DB.nets.list()).sort((a, b) => b.day.localeCompare(a.day));
  $("#body").innerHTML = `<form class="card" id="nf"><h2 style="margin-top:0">Add nets session</h2>
    <div class="cols"><div><label>Date</label><input name="day" type="date" required value="${U.today()}"></div><div><label>Place</label><input name="place" placeholder="Ground / nets"></div></div>
    <div class="cols"><div><label>Start time</label><input name="start_time" type="time" value="06:00"></div><div><label>End time</label><input name="end_time" type="time" value="07:30"></div></div>
    <label>Focus</label><input name="focus" placeholder="Batting against pace, fielding drills...">
    <label>Notes</label><textarea name="notes" placeholder="What to bring, who bowls first..."></textarea>
    <button class="btn" type="submit">Add session</button></form>
    <div class="card">${list.map(n => `<div class="arow"><div class="grow"><b>${esc(U.fmtDay(n.day))}${n.focus ? " &middot; " + esc(n.focus) : ""}</b>
      <span class="sub">${esc([U.fmtTime(n.start_time), U.fmtTime(n.end_time)].filter(Boolean).join(" to "))}${n.place ? " &middot; " + esc(n.place) : ""}</span></div>
      <button class="btn danger inline" data-del="${esc(n.id)}">Delete</button></div>`).join("") || '<div class="empty">No sessions yet</div>'}</div>`;
  $("#nf").onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(e.target);
    try { await DB.nets.save({ day: fd.get("day"), start_time: fd.get("start_time"), end_time: fd.get("end_time"), place: fd.get("place").trim(), focus: fd.get("focus").trim(), notes: fd.get("notes").trim() }); toast("Session added"); netsTab(); }
    catch (err) { toast(err.message, true); }
  };
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    if (!confirm("Delete this session?")) return;
    try { await DB.nets.remove(b.dataset.del); toast("Deleted"); netsTab(); } catch (err) { toast(err.message, true); }
  });
}

/* ---------- videos (separate upload) ---------- */
async function videosTab() {
  const [vids, nets] = await Promise.all([DB.videos.list(), DB.nets.list()]);
  nets.sort((a, b) => b.day.localeCompare(a.day));
  $("#body").innerHTML = `<form class="card" id="vf"><h2 style="margin-top:0">Add video</h2>
    <label>Title</label><input name="title" required placeholder="Net session 6 Dec: Karthik batting">
    <label>YouTube / video link</label><input name="url" placeholder="https://youtu.be/...">
    <div class="msg">Best for long videos: upload to YouTube (Unlisted) and paste the link here. It is free and plays smoothly.</div>
    <label>Or upload a video file (max 50 MB)</label><input name="file" type="file" accept="video/*">
    <label>Nets session (optional)</label><select name="session_id"><option value="">Not linked</option>${nets.map(n => `<option value="${esc(n.id)}">${esc(U.fmtDay(n.day) + (n.focus ? " - " + n.focus : ""))}</option>`).join("")}</select>
    <button class="btn" type="submit">Add video</button></form>
    <div class="card">${vids.map(v => `<div class="arow"><div class="grow"><b>${esc(v.title)}</b><span class="sub">${esc(v.kind)} &middot; ${esc(U.fmtDate((v.created_at || "").slice(0, 10)))}</span></div>
      <button class="btn danger inline" data-del="${esc(v.id)}">Delete</button></div>`).join("") || '<div class="empty">No videos yet</div>'}</div>`;
  $("#vf").onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(e.target), btn = e.target.querySelector("[type=submit]");
    btn.disabled = true; btn.textContent = "Uploading...";
    try {
      let url = (fd.get("url") || "").trim(), kind = "link"; const file = fd.get("file");
      if (file && file.size) {
        if (file.size > 50 * 1024 * 1024) throw new Error("File is over 50 MB. Upload it to YouTube and paste the link.");
        const ext = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
        url = await DB.upload("videos", file, U.uid() + "." + ext); kind = "file";
      } else {
        if (!U.safeUrl(url)) throw new Error("Paste a link starting with https:// or choose a file");
        kind = U.videoKind(url);
      }
      await DB.videos.save({ title: fd.get("title").trim(), url, kind, session_id: fd.get("session_id") || null });
      toast("Video added"); videosTab();
    } catch (err) { toast(err.message || "Could not add video", true); btn.disabled = false; btn.textContent = "Add video"; }
  };
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    if (!confirm("Delete this video?")) return;
    try { await DB.videos.remove(b.dataset.del); toast("Deleted"); videosTab(); } catch (err) { toast(err.message, true); }
  });
}

/* ---------- matches (delete only; new matches come from the HSCC scorer) ---------- */
async function matchesTab() {
  const list = (await DB.matches.list()).sort((a, b) => b.date.localeCompare(a.date));
  $("#body").innerHTML = `<div class="card"><p class="sub" style="margin-bottom:8px">New matches are added by the <a href="../hscc/" style="text-decoration:underline">HSCC scorer</a>. Here you can remove a match saved by mistake.</p>
    ${list.map(m => `<div class="arow"><div class="grow"><b>vs ${esc(m.opp)}</b><span class="sub">${esc(U.fmtDate(m.date))} &middot; ${esc(m.source || "")}</span></div>
      <button class="btn danger inline" data-del="${esc(m.id)}">Delete</button></div>`).join("") || '<div class="empty">No matches yet</div>'}</div>`;
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    if (!confirm("Delete this match? Player stats will update.")) return;
    try { await DB.matches.remove(b.dataset.del); toast("Deleted"); matchesTab(); } catch (err) { toast(err.message, true); }
  });
}

/* ---------- start ---------- */
(async function init() {
  $("#demoBar").hidden = !DB.demo;
  $("#out").onclick = async e => { e.preventDefault(); await DB.signOut(); loginView(); };
  try { (await DB.user()) ? panel() : loginView(); } catch (e) { loginView(); }
})();
