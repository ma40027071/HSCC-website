/* Small helpers shared by every page. */
const U = {
  ROLES: ["Batter", "Bowler", "All-rounder", "Wicketkeeper"],
  BAT_HANDS: ["Right", "Left"],
  BOWL_ARMS: ["None", "Right", "Left"],
  BOWL_STYLES: ["Fast", "Fast-medium", "Medium", "Off spin", "Leg spin", "Orthodox spin", "Chinaman"],

  $(s, r = document) { return r.querySelector(s); },
  $$(s, r = document) { return [...r.querySelectorAll(s)]; },
  esc(v) { return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); },
  safeUrl(u) { return /^https:\/\//i.test(u || "") ? u : ""; },
  uid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
  today() { return new Date().toLocaleDateString("en-CA"); },
  fmtDate(d) { return d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : ""; },
  fmtDay(d) { return d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : ""; },
  fmtTime(t) {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    if (isNaN(h)) return t;
    return ((h % 12) || 12) + ":" + String(m || 0).padStart(2, "0") + " " + (h >= 12 ? "PM" : "AM");
  },
  balls(o) { const w = Math.floor(o); return w * 6 + Math.round((o - w) * 10); },

  batText(p) { return p.bat_hand ? p.bat_hand + "-hand bat" : ""; },
  bowlText(p) {
    if (!p.bowl_arm || p.bowl_arm === "None") return "Does not bowl";
    return p.bowl_arm + "-arm " + (p.bowl_style || "").toLowerCase();
  },

  /* Pull the video id out of the usual YouTube link shapes. */
  ytId(url) {
    try {
      const u = new URL(url);
      if (u.hostname === "youtu.be") return u.pathname.slice(1).split("/")[0];
      if (/(^|\.)youtube\.com$/.test(u.hostname)) {
        if (u.searchParams.get("v")) return u.searchParams.get("v");
        const m = u.pathname.match(/^\/(shorts|live|embed)\/([\w-]{6,})/);
        if (m) return m[2];
      }
    } catch (e) {}
    return "";
  },
  videoKind(url) { return this.ytId(url) ? "youtube" : "link"; },

  /* Shrink a photo before upload so it stays small (free storage). */
  resizeImage(file, max = 480) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? res(b) : rej(new Error("Could not read image")), "image/jpeg", 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Could not read image")); };
      img.src = url;
    });
  }
};
