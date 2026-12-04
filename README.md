# Hit Squad Cricket Club (HSCC)

Club website, player profiles and stats, morning nets schedule with videos, an admin panel, and **HSCC**, a ball-by-ball live scoring app. Free to run: GitHub Pages for hosting, Supabase for the database.

No build step and no npm. It is plain HTML, CSS and JavaScript.

## What you get

| Page | URL | What it does |
|---|---|---|
| Website | `/` | Home, Players (filter and search), Player profile, Matches and scorecards, Stats leaderboards, Nets and videos, Live score |
| Admin | `/admin/` | Add or edit players (photo, batting hand, bowling type, Stumps and CricHeroes links), nets sessions, videos (link or file), delete wrong matches |
| HSCC scorer | `/hscc/` | Phone scoring app: runs, extras, wickets, undo, innings, result. Saving a match updates all stats |

Player profile shows: role, **batting hand (Right/Left)**, **bowling arm and style** (for example "Right-arm off spin"), career stats, match log, and buttons to their **Stumps** and **CricHeroes** profiles.

## 1. Try it right now (demo mode)

Leave `js/config.js` as it is and open the site with any local server:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Demo mode uses sample data saved in your browser only. Admin and scorer: any email, password `demo`.

## 2. Go live (about 20 minutes, free)

### A. Create the database (Supabase)

1. Make a free project at <https://supabase.com>.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, press **Run**. This creates the tables, the safety rules and the photo and video storage.
3. Open **Authentication, Users, Add user** and create your admin account (email and password). Tick auto-confirm.
4. Open **Authentication** settings and turn **off** "Allow new users to sign up". Now only the account you made can log in and edit.
5. Open **Project Settings, API**. Copy the **Project URL** and the **anon public key**.
6. Put them in `js/config.js`:

```js
supabaseUrl: "https://xxxxxxxx.supabase.co",
supabaseAnonKey: "eyJ...",
```

The anon key is meant to be public. The rules in `schema.sql` let everyone read, but only your signed-in admin write. Never put the `service_role` key in this project.

### B. Put it on GitHub and host it (GitHub Pages)

```bash
git init
git add .
git commit -m "HSCC website"
git branch -M main
git remote add origin https://github.com/YOUR-USER/YOUR-REPO.git
git push -u origin main
```

Then in the GitHub repo: **Settings, Pages, Source: GitHub Actions**. The workflow `.github/workflows/pages.yml` publishes the site on every push. Your site will be at `https://YOUR-USER.github.io/YOUR-REPO/`, the admin at `/admin/` and the scorer at `/hscc/`.

### C. Keep the free database awake (recommended)

Free Supabase projects pause after about a week with no activity. In the repo go to **Settings, Secrets and variables, Actions** and add:

- `SUPABASE_URL` : your project URL
- `SUPABASE_ANON_KEY` : your anon key

`.github/workflows/keepalive.yml` then pings the database twice a week. If a project does get paused, press Restore in the Supabase dashboard.

## 3. Using it

**Add players:** `/admin/`, Players, Add player. Set role, batting hand, bowling arm and style, photo, bio, jersey number, and paste their Stumps and CricHeroes profile links (must start with `https://`). Untick "Show on website" to hide a player without losing their stats.

**Nets and videos (separate uploads):**
- Nets tab: add date, time, place, focus, notes. Shown on the Nets page and the home page.
- Videos tab: paste a YouTube link (best: upload to YouTube as *Unlisted*, it is free and plays smoothly), or upload a file up to 50 MB. Optionally link a video to a nets session.

**Score a match:** open `/hscc/` on the scorer's phone, sign in, pick the playing XI, start. Everyone watching the website's **Live** tab sees the score update every few seconds. Press **Save match and publish** at the end: the scorecard is stored and every player's stats update automatically.
Add a YouTube live link in the setup screen and a "Watch live video" button appears on the Live page.

## About Stumps and CricHeroes

Neither app offers a public way to pull data into another site, so scores are **not** copied from them automatically. What this project does: each player has Stumps and CricHeroes profile buttons, and you can put your team pages in `js/config.js` (`stumpsUrl`, `cricheroesUrl`) to show them in the footer. To get stats on this site, score matches with HSCC.

## Free plan limits

- Supabase free: 500 MB database, 1 GB file storage, 50 MB per file. Photos are shrunk to about 480 px before upload. For long videos use YouTube links.
- Live score works by checking the database every 5 seconds per viewer. That is fine for a club.

## Project structure

```
index.html            public website
admin/index.html      admin panel
hscc/index.html       HSCC scoring app
css/styles.css        all styling
js/config.js          your settings (edit this)
js/db.js              data layer: Supabase, or demo mode
js/engine.js          cricket scoring rules (pure functions)
js/stats.js           results and player statistics
js/site.js            public website
js/admin.js           admin panel
js/hscc.js            scoring app
js/demo-data.js       sample data for demo mode (safe to delete later)
supabase/schema.sql   database tables, security rules, storage
.github/workflows/    GitHub Pages deploy, keep-alive
```

## Good to know

- Anyone can read the data. Only your admin login can change it. Use a strong admin password.
- The scorer saves the match on the phone after every ball, so a refresh or lost signal does not lose the innings.
- A saved match can be removed from the admin Matches tab if you scored it wrongly.
- Rules covered by the scorer: wides, no balls, byes, leg byes, run outs, all wicket types, strike rotation, bowler change each over, all out, target chase. Not covered: penalty runs, DLS, retired batters, free hit.

## Troubleshooting

- **"Could not load data"** : check `supabaseUrl` and `supabaseAnonKey` in `js/config.js`, and that you ran `schema.sql`.
- **Sign in fails** : create the user in Supabase Authentication, Users, with auto-confirm ticked.
- **Photo or video upload fails** : the storage buckets `photos` and `videos` come from `schema.sql`; run it again if they are missing.
- **Changes not showing** : hard refresh the page. GitHub Pages can take a minute after a push.
