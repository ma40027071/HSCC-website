/* HSCC settings. Edit this file, commit, push.
   Leave supabaseUrl / supabaseAnonKey empty to run in DEMO mode (sample data, saved only in your browser).
   The anon key is meant to be public. Your data is protected by the row level security rules in supabase/schema.sql. */
window.HSCC_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: "",

  club: {
    name: "Hit Squad Cricket Club",
    teamName: "Hit Squad",      // short name used on scorecards
    short: "HSCC",
    tagline: "Local matches. Big hits. One squad.",
    // optional: your team pages on other apps (must start with https://)
    stumpsUrl: "",
    cricheroesUrl: "",
    instagramUrl: "",
    whatsappUrl: ""
  }
};
