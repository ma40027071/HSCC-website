-- Hit Squad Cricket Club (HSCC): database schema for Supabase.
-- Run this whole file once: Supabase dashboard -> SQL Editor -> New query -> paste -> Run.

-- ---------- Tables ----------
create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  jersey int,
  role text not null default 'Batter',          -- Batter | Bowler | All-rounder | Wicketkeeper
  bat_hand text not null default 'Right',       -- Right | Left
  bowl_arm text not null default 'None',        -- None | Right | Left
  bowl_style text not null default '',          -- Fast | Fast-medium | Medium | Off spin | Leg spin | Orthodox spin | Chinaman
  photo_url text not null default '',
  bio text not null default '',
  is_captain boolean not null default false,
  is_vc boolean not null default false,
  stumps_url text not null default '',
  cricheroes_url text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists matches (
  id text primary key,
  played_on date not null,
  opponent text not null,
  venue text not null default '',
  overs int not null default 20,
  bat_first boolean not null default true,
  extras int not null default 0,
  our_overs text not null default '',
  opp_runs int not null default 0,
  opp_wkts int not null default 0,
  opp_overs text not null default '',
  bat jsonb not null default '[]'::jsonb,       -- [[playerId, runs, balls, fours, sixes, out], ...]
  bowl jsonb not null default '[]'::jsonb,      -- [[playerId, overs, runs, wickets], ...]
  source text not null default 'hscc',
  created_at timestamptz not null default now()
);

create table if not exists nets_sessions (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  start_time text not null default '',          -- 'HH:MM' (24h)
  end_time text not null default '',
  place text not null default '',
  focus text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,                            -- YouTube link, any https link, or an uploaded file's public URL
  kind text not null default 'link',            -- youtube | file | link
  session_id uuid references nets_sessions(id) on delete set null,
  created_at timestamptz not null default now()
);

-- single row holding the live match snapshot
create table if not exists live (
  id int primary key default 1 check (id = 1),
  data jsonb,
  updated_at timestamptz not null default now()
);
insert into live (id, data) values (1, null) on conflict (id) do nothing;

-- ---------- Row level security ----------
-- Everyone can READ. Only a signed-in user (your admin account) can WRITE.
alter table players       enable row level security;
alter table matches       enable row level security;
alter table nets_sessions enable row level security;
alter table videos        enable row level security;
alter table live          enable row level security;

do $$
declare t text;
begin
  foreach t in array array['players','matches','nets_sessions','videos','live'] loop
    execute format('drop policy if exists "public read" on %I', t);
    execute format('drop policy if exists "admin write" on %I', t);
    execute format('create policy "public read" on %I for select using (true)', t);
    execute format('create policy "admin write" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ---------- Storage (photos and nets videos) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('photos', 'photos', true, 5242880),
       ('videos', 'videos', true, 52428800)      -- 50 MB: the free plan limit per file
on conflict (id) do nothing;

drop policy if exists "public read media" on storage.objects;
drop policy if exists "admin upload media" on storage.objects;
drop policy if exists "admin delete media" on storage.objects;
create policy "public read media"  on storage.objects for select using (bucket_id in ('photos','videos'));
create policy "admin upload media" on storage.objects for insert to authenticated with check (bucket_id in ('photos','videos'));
create policy "admin delete media" on storage.objects for delete to authenticated using (bucket_id in ('photos','videos'));
