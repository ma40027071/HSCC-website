-- Stats upgrade: new columns only. Safe to run more than once. Nothing is deleted.

-- A) The multi-team app (run this in the Supabase project the app uses)
alter table public.t_matches add column if not exists format text not null default 'Club';
alter table public.t_matches add column if not exists record jsonb;

-- B) The Hit Squad website tables. Run ONLY if the website uses Supabase (not demo mode), and BEFORE scoring a match with the new scorer.
-- alter table public.matches add column if not exists format text not null default 'Club';
-- alter table public.matches add column if not exists extra jsonb;
