/* Data layer. One API, two back ends:
   - Supabase (real database, when js/config.js has your URL and key)
   - Demo mode (sample data kept in this browser's localStorage)
   Pages only talk to DB.*, so nothing else changes between the two. */
const DB = (() => {
  const cfg = window.HSCC_CONFIG;
  const demo = !(cfg.supabaseUrl && cfg.supabaseAnonKey);
  const SUPABASE_CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

  /* ---------- tiny local store (demo mode) ---------- */
  const mem = {};
  const ls = {
    get(k, d) { try { const v = localStorage.getItem("hscc_demo_" + k); if (v) return JSON.parse(v); } catch (e) {} return mem[k] ? JSON.parse(mem[k]) : d; },
    set(k, v) { const s = JSON.stringify(v); mem[k] = s; try { localStorage.setItem("hscc_demo_" + k, s); } catch (e) {} }
  };
  const seed = (k, fallback) => { const v = ls.get(k, null); if (v) return v; ls.set(k, fallback); return JSON.parse(JSON.stringify(fallback)); };
  const PLAYER_DEFAULTS = { jersey: null, role: "Batter", bat_hand: "Right", bowl_arm: "None", bowl_style: "", photo_url: "", bio: "", is_captain: false, is_vc: false, stumps_url: "", cricheroes_url: "", active: true };
  const withDefaults = p => ({ ...PLAYER_DEFAULTS, ...p });

  /* ---------- Supabase client (loaded only when needed) ---------- */
  let sbPromise = null;
  const client = () => {
    if (!sbPromise) sbPromise = import(SUPABASE_CDN).then(m => m.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey));
    return sbPromise;
  };
  const check = ({ data, error }) => { if (error) throw new Error(error.message || String(error)); return data; };

  /* match: app format <-> database row */
  const matchToRow = m => ({ id: m.id, played_on: m.date, opponent: m.opp, venue: m.venue || "", overs: m.overs, bat_first: !!m.batFirst,
    extras: m.extras || 0, our_overs: String(m.ourOvers || ""), opp_runs: m.oppScore.runs, opp_wkts: m.oppScore.wkts, opp_overs: String(m.oppScore.overs),
    bat: m.bat, bowl: m.bowl, source: m.source || "hscc",
    format: m.format || "Club", extra: { field: m.field || [], parts: m.parts || [], xi: m.xi || [] } });
  const rowToMatch = r => ({ id: r.id, date: r.played_on, opp: r.opponent, venue: r.venue, overs: r.overs, batFirst: r.bat_first, extras: r.extras,
    ourOvers: r.our_overs, oppScore: { runs: r.opp_runs, wkts: r.opp_wkts, overs: r.opp_overs }, bat: r.bat || [], bowl: r.bowl || [], source: r.source,
    format: r.format || "Club", field: (r.extra && r.extra.field) || [], parts: (r.extra && r.extra.parts) || [], xi: (r.extra && r.extra.xi) || [] });

  const PLAYER_FIELDS = ["name", "jersey", "role", "bat_hand", "bowl_arm", "bowl_style", "photo_url", "bio", "is_captain", "is_vc", "stumps_url", "cricheroes_url", "active"];
  const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));

  /* generic helpers for the demo store */
  const demoSave = (key, seedData, make) => async item => {
    const list = seed(key, seedData);
    if (item.id) { const i = list.findIndex(x => x.id === item.id); if (i >= 0) list[i] = { ...list[i], ...item }; else list.push(item); }
    else { item = make({ ...item, id: U.uid() }); list.push(item); }
    ls.set(key, list); return item;
  };
  const demoRemove = (key, seedData) => async id => { ls.set(key, seed(key, seedData).filter(x => x.id !== id)); };

  /* ---------- the API ---------- */
  const api = {
    demo,

    /* --- auth --- */
    async user() {
      if (demo) { try { return sessionStorage.getItem("hscc_demo_user") ? { email: "demo@hscc" } : null; } catch (e) { return mem.user ? { email: "demo@hscc" } : null; } }
      const sb = await client(); const { data } = await sb.auth.getSession();
      return data.session ? data.session.user : null;
    },
    async signIn(email, password) {
      if (demo) { if (password !== "demo") throw new Error("Demo mode: the password is demo"); try { sessionStorage.setItem("hscc_demo_user", "1"); } catch (e) { mem.user = 1; } return; }
      const sb = await client(); check(await sb.auth.signInWithPassword({ email, password }));
    },
    async signOut() {
      if (demo) { try { sessionStorage.removeItem("hscc_demo_user"); } catch (e) {} delete mem.user; return; }
      const sb = await client(); await sb.auth.signOut();
    },

    /* --- players --- */
    players: {
      async list() {
        if (demo) return seed("players", DEMO.players).map(withDefaults).sort((a, b) => (a.jersey ?? 999) - (b.jersey ?? 999));
        const sb = await client(); return check(await sb.from("players").select("*").order("jersey", { ascending: true, nullsFirst: false }));
      },
      async save(p) {
        if (demo) return demoSave("players", DEMO.players, x => withDefaults(x))(p);
        const sb = await client(), body = pick(p, PLAYER_FIELDS);
        if (p.id) return check(await sb.from("players").update(body).eq("id", p.id).select().single());
        return check(await sb.from("players").insert(body).select().single());
      },
      async remove(id) {
        if (demo) return demoRemove("players", DEMO.players)(id);
        const sb = await client(); check(await sb.from("players").delete().eq("id", id));
      }
    },

    /* --- matches --- */
    matches: {
      async list() {
        if (demo) return seed("matches", DEMO.matches);
        const sb = await client(); return check(await sb.from("matches").select("*").order("played_on", { ascending: false })).map(rowToMatch);
      },
      async save(m) {
        if (demo) { const list = seed("matches", DEMO.matches).filter(x => x.id !== m.id); list.push(m); ls.set("matches", list); return m; }
        const sb = await client(); check(await sb.from("matches").upsert(matchToRow(m))); return m;
      },
      async remove(id) {
        if (demo) return demoRemove("matches", DEMO.matches)(id);
        const sb = await client(); check(await sb.from("matches").delete().eq("id", id));
      }
    },

    /* --- nets sessions --- */
    nets: {
      async list() {
        if (demo) return seed("nets", DEMO.nets);
        const sb = await client(); return check(await sb.from("nets_sessions").select("*").order("day", { ascending: true }));
      },
      async save(n) {
        const body = pick(n, ["day", "start_time", "end_time", "place", "focus", "notes"]);
        if (demo) return demoSave("nets", DEMO.nets, x => x)(n);
        const sb = await client();
        if (n.id) return check(await sb.from("nets_sessions").update(body).eq("id", n.id).select().single());
        return check(await sb.from("nets_sessions").insert(body).select().single());
      },
      async remove(id) {
        if (demo) return demoRemove("nets", DEMO.nets)(id);
        const sb = await client(); check(await sb.from("nets_sessions").delete().eq("id", id));
      }
    },

    /* --- nets videos (link or uploaded file) --- */
    videos: {
      async list() {
        if (demo) return seed("videos", DEMO.videos);
        const sb = await client(); return check(await sb.from("videos").select("*").order("created_at", { ascending: false }));
      },
      async save(v) {
        const body = pick(v, ["title", "url", "kind", "session_id"]);
        if (demo) return demoSave("videos", DEMO.videos, x => ({ ...x, created_at: new Date().toISOString() }))(v);
        const sb = await client(); return check(await sb.from("videos").insert(body).select().single());
      },
      async remove(id) {
        if (demo) return demoRemove("videos", DEMO.videos)(id);
        const sb = await client(); check(await sb.from("videos").delete().eq("id", id));
      }
    },

    /* --- live match snapshot --- */
    live: {
      async get() {
        if (demo) return ls.get("live", null);
        const sb = await client(); const r = check(await sb.from("live").select("data").eq("id", 1).maybeSingle());
        return r ? r.data : null;
      },
      async set(data) {
        if (demo) { ls.set("live", data); return; }
        const sb = await client(); check(await sb.from("live").upsert({ id: 1, data, updated_at: new Date().toISOString() }));
      },
      async clear() {
        if (demo) { ls.set("live", null); return; }
        const sb = await client(); check(await sb.from("live").upsert({ id: 1, data: null, updated_at: new Date().toISOString() }));
      }
    },

    /* --- file upload: returns a public URL --- */
    async upload(bucket, blob, name) {
      if (demo) {
        if (bucket === "videos") throw new Error("Video upload needs Supabase. In demo mode, paste a YouTube link instead.");
        return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error("Could not read file")); r.readAsDataURL(blob); });
      }
      const sb = await client();
      check(await sb.storage.from(bucket).upload(name, blob, { contentType: blob.type || undefined, upsert: false }));
      return sb.storage.from(bucket).getPublicUrl(name).data.publicUrl;
    }
  };
  return api;
})();
