-- bside database, security rules and photo storage.
-- Paste the whole file into Supabase > SQL Editor and press Run. Safe to run again.

-- ───────── Tables ─────────

create table if not exists public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  username          text not null unique
                    check (username ~ '^[a-z0-9._]{3,20}$' and username ~ '[a-z0-9]')
                    check (username not in ('edit','api','auth','admin','login','logout','signup','settings','about','help',
                                            'support','terms','privacy','www','bside','sample','kai','favicon.ico',
                                            'robots.txt','sitemap.xml','_next')),
  display_name      text not null default '' check (char_length(display_name) <= 40),
  avatar_url        text check (avatar_url ~ '^https://' and char_length(avatar_url) <= 400),
  status_text       text not null default '' check (char_length(status_text) <= 80),
  timezone          text not null default 'UTC' check (char_length(timezone) <= 60),
  theme             text not null default 'open_journal'
                    check (theme in ('open_journal','summer_clothesline','y2k_daisy','tokyo_zine')),
  photo_layout      text not null default 'polaroid' check (photo_layout in ('polaroid','film_strip')),
  analog_filter     boolean not null default true,
  stickers          jsonb not null default '[]'
                    check (jsonb_typeof(stickers) = 'array' and jsonb_array_length(stickers) <= 3),
  pinned_song       jsonb check (pinned_song is null or octet_length(pinned_song::text) <= 1500),
  socials           jsonb not null default '{}'
                    check (jsonb_typeof(socials) = 'object' and octet_length(socials::text) <= 2000),
  wall_auto_approve boolean not null default false,
  question          text not null default '' check (char_length(question) <= 100),
  question_set_at   timestamptz,
  capsule_title     text not null default '' check (char_length(capsule_title) <= 40),
  capsule_opens_at  timestamptz,
  roll_enabled      boolean not null default true,
  created_at        timestamptz not null default now()
);

-- For a database made with an earlier copy of this file.
alter table public.profiles add column if not exists question text not null default '' check (char_length(question) <= 100);
alter table public.profiles add column if not exists question_set_at timestamptz;
alter table public.profiles add column if not exists capsule_title text not null default '' check (char_length(capsule_title) <= 40);
alter table public.profiles add column if not exists capsule_opens_at timestamptz;
alter table public.profiles add column if not exists roll_enabled boolean not null default true;
alter table public.profiles alter column wall_auto_approve set default false;

create table if not exists public.scrapbook_photos (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  image_url  text not null check (image_url ~ '^https://' and char_length(image_url) <= 400),
  caption    text not null default '' check (char_length(caption) <= 60),
  position   smallint not null check (position between 1 and 3),
  unique (profile_id, position)
);

create table if not exists public.wall_entries (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  author_name text not null default 'anon' check (char_length(author_name) between 1 and 24),
  entry_type  text not null check (entry_type in ('note','song','doodle')),
  paper_style text not null default 'scrap' check (paper_style in ('scrap','ticket','postcard')),
  content     text not null default '' check (char_length(content) <= 140),
  song_url    text check (song_url is null or (char_length(song_url) <= 300 and
              song_url ~ '^https://(open\.spotify\.com|youtu\.be|(www\.|m\.|music\.)?youtube\.com)/')),
  -- A drawing may be 5 KB of text. Postgres adds spaces when it prints JSON, so they are not counted.
  doodle_data jsonb check (doodle_data is null or
              (octet_length(doodle_data::text) <= 8000 and octet_length(replace(doodle_data::text, ' ', '')) <= 5120)),
  is_approved boolean not null default false,
  is_pinned   boolean not null default false,
  created_at  timestamptz not null default now(),
  opens_at    timestamptz,
  answer_to   text check (char_length(answer_to) <= 100),
  report_count int not null default 0,
  reviewed    boolean not null default false,
  check (entry_type <> 'note' or char_length(btrim(content)) > 0),
  check (entry_type <> 'song' or char_length(btrim(content)) > 0),
  check (entry_type <> 'doodle' or doodle_data is not null)
);

alter table public.wall_entries add column if not exists opens_at timestamptz;
alter table public.wall_entries add column if not exists answer_to text check (char_length(answer_to) <= 100);
alter table public.wall_entries add column if not exists report_count int not null default 0;
alter table public.wall_entries add column if not exists reviewed boolean not null default false;
alter table public.wall_entries add column if not exists owner_heart boolean not null default false;
alter table public.wall_entries add column if not exists owner_reply text not null default '' check (char_length(owner_reply) <= 140);
alter table public.wall_entries add column if not exists slam jsonb check (slam is null or (jsonb_typeof(slam) = 'object' and octet_length(slam::text) <= 1200));

create index if not exists wall_entries_by_profile on public.wall_entries (profile_id, created_at desc);

-- Photos that friends add. The files sit in the private "roll" bucket.
create table if not exists public.roll_photos (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  author_name  text not null default 'anon' check (char_length(author_name) between 1 and 24),
  caption      text not null default '' check (char_length(caption) <= 60),
  path         text not null unique check (path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'),
  is_approved  boolean not null default false,
  shows_at     timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  report_count int not null default 0,
  reviewed     boolean not null default false
);
create index if not exists roll_photos_by_profile on public.roll_photos (profile_id, shows_at desc);

-- ───────── Visitors cannot choose their own approval, pin or date ─────────

create or replace function public.guard_wall_entry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner profiles%rowtype;
  recent int;
begin
  select * into owner from profiles where id = new.profile_id for update;

  -- Slow down floods, even from scripts that skip the 60 second wait in the browser.
  select count(*) into recent from wall_entries
   where profile_id = new.profile_id and created_at > now() - interval '1 minute';
  if recent >= 10 then
    raise exception 'This wall is busy. Try again in a minute.';
  end if;

  new.id := gen_random_uuid();
  new.is_approved := coalesce(owner.wall_auto_approve, false);
  new.is_pinned := false;
  new.created_at := now();
  new.report_count := 0;
  new.reviewed := false;
  new.owner_heart := false;
  new.owner_reply := '';
  -- A visitor only asks to seal or to answer. The date and the question come from the owner.
  if new.opens_at is not null then
    new.opens_at := case when owner.capsule_opens_at > now() then owner.capsule_opens_at end;
  end if;
  if new.answer_to is not null then
    new.answer_to := nullif(owner.question, '');
  end if;
  return new;
end;
$$;

drop trigger if exists guard_wall_entry on public.wall_entries;
create trigger guard_wall_entry
  before insert on public.wall_entries
  for each row execute function public.guard_wall_entry();

-- A friend's photo always waits for the owner, and shows from the next day in the owner's time zone.
create or replace function public.guard_roll_photo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner profiles%rowtype;
  waiting int;
begin
  select * into owner from profiles where id = new.profile_id for update;
  if not coalesce(owner.roll_enabled, false) then
    raise exception 'This photo roll is closed.';
  end if;
  if split_part(new.path, '/', 1) <> new.profile_id::text then
    raise exception 'That photo is in the wrong folder.';
  end if;
  select count(*) into waiting from roll_photos where profile_id = new.profile_id and not is_approved;
  if waiting >= 30 then
    raise exception 'This roll is full until the owner checks it.';
  end if;

  new.id := gen_random_uuid();
  new.is_approved := false;
  new.reviewed := false;
  new.report_count := 0;
  new.created_at := now();
  begin
    new.shows_at := (date_trunc('day', now() at time zone owner.timezone) + interval '1 day') at time zone owner.timezone;
  exception when others then
    new.shows_at := (date_trunc('day', now() at time zone 'UTC') + interval '1 day') at time zone 'UTC';
  end;
  return new;
end;
$$;

drop trigger if exists guard_roll_photo on public.roll_photos;
create trigger guard_roll_photo
  before insert on public.roll_photos
  for each row execute function public.guard_roll_photo();

-- ───────── Reporting ─────────
-- Anyone can report what they can see. Three reports take it down until the owner looks.
create or replace function public.report_item(kind text, item uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if kind = 'note' then
    update wall_entries
       set report_count = least(report_count + 1, 99),
           is_approved = case when not reviewed and report_count + 1 >= 3 then false else is_approved end
     where id = item and is_approved and (opens_at is null or opens_at <= now());
  elsif kind = 'photo' then
    update roll_photos
       set report_count = least(report_count + 1, 99),
           is_approved = case when not reviewed and report_count + 1 >= 3 then false else is_approved end
     where id = item and is_approved and shows_at <= now();
  end if;
end;
$$;

-- How many are still shut or developing, without showing what is in them.
create or replace function public.waiting_counts(page uuid)
returns table (sealed int, developing int)
language sql
stable
security definer
set search_path = public
as $$
  select
    (select count(*)::int from wall_entries where profile_id = page and is_approved and opens_at > now()),
    (select count(*)::int from roll_photos where profile_id = page and is_approved and shows_at > now());
$$;

revoke all on function public.report_item(text, uuid), public.waiting_counts(uuid) from public;
grant execute on function public.report_item(text, uuid), public.waiting_counts(uuid) to anon, authenticated;

-- ───────── Row level security ─────────

alter table public.profiles         enable row level security;
alter table public.scrapbook_photos enable row level security;
alter table public.wall_entries     enable row level security;
alter table public.roll_photos      enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.scrapbook_photos, public.wall_entries to anon, authenticated;
grant insert, update, delete on public.profiles, public.scrapbook_photos to authenticated;
grant insert on public.wall_entries to anon, authenticated;
grant update, delete on public.wall_entries to authenticated;
grant select, insert on public.roll_photos to anon, authenticated;
grant update, delete on public.roll_photos to authenticated;

drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles for select using (true);
drop policy if exists "owner adds profile" on public.profiles;
create policy "owner adds profile" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "owner edits profile" on public.profiles;
create policy "owner edits profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists "owner removes profile" on public.profiles;
create policy "owner removes profile" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

drop policy if exists "photos are public" on public.scrapbook_photos;
create policy "photos are public" on public.scrapbook_photos for select using (true);
drop policy if exists "owner manages photos" on public.scrapbook_photos;
create policy "owner manages photos" on public.scrapbook_photos for all to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);

drop policy if exists "approved notes are public" on public.wall_entries;
create policy "approved notes are public" on public.wall_entries for select
  using (is_approved and (opens_at is null or opens_at <= now()));
drop policy if exists "owner reads all notes" on public.wall_entries;
create policy "owner reads all notes" on public.wall_entries for select to authenticated using ((select auth.uid()) = profile_id);
drop policy if exists "anyone can sign a wall" on public.wall_entries;
create policy "anyone can sign a wall" on public.wall_entries for insert to anon, authenticated
  with check (char_length(content) <= 140 and char_length(author_name) <= 24);
drop policy if exists "owner moderates notes" on public.wall_entries;
create policy "owner moderates notes" on public.wall_entries for update to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);
drop policy if exists "owner deletes notes" on public.wall_entries;
create policy "owner deletes notes" on public.wall_entries for delete to authenticated using ((select auth.uid()) = profile_id);

drop policy if exists "developed photos are public" on public.roll_photos;
create policy "developed photos are public" on public.roll_photos for select using (is_approved and shows_at <= now());
drop policy if exists "owner reads whole roll" on public.roll_photos;
create policy "owner reads whole roll" on public.roll_photos for select to authenticated using ((select auth.uid()) = profile_id);
drop policy if exists "friends add to a roll" on public.roll_photos;
create policy "friends add to a roll" on public.roll_photos for insert to anon, authenticated
  with check (char_length(caption) <= 60 and char_length(author_name) <= 24);
drop policy if exists "owner moderates roll" on public.roll_photos;
create policy "owner moderates roll" on public.roll_photos for update to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);
drop policy if exists "owner deletes roll" on public.roll_photos;
create policy "owner deletes roll" on public.roll_photos for delete to authenticated using ((select auth.uid()) = profile_id);

-- ───────── Photo storage ─────────
-- WebP, or JPEG from iPhones (Safari cannot write WebP). 110 KB at most.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 112640, array['image/webp','image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Each person can only touch the folder named after their own account.
drop policy if exists "bside owner uploads" on storage.objects;
create policy "bside owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "bside owner lists" on storage.objects;
create policy "bside owner lists" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "bside owner replaces" on storage.objects;
create policy "bside owner replaces" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "bside owner removes" on storage.objects;
create policy "bside owner removes" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ───────── Friends' photo roll: a private bucket ─────────
-- Friends can drop a file in, but nobody else can open it until the owner approves it
-- and the next day has come. So it cannot be used as free picture hosting.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('roll', 'roll', false, 112640, array['image/webp','image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.roll_can_upload(file text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select file ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'
     and exists (select 1 from profiles where id::text = split_part(file, '/', 1) and roll_enabled)
     -- At most 30 uploads a day for one page.
     and (select count(*) from storage.objects
           where bucket_id = 'roll' and name like split_part(file, '/', 1) || '/%'
             and created_at > now() - interval '1 day') < 30;
$$;

create or replace function public.roll_is_visible(file text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from roll_photos where path = file and is_approved and shows_at <= now());
$$;

grant execute on function public.roll_can_upload(text), public.roll_is_visible(text) to anon, authenticated;

drop policy if exists "bside friend drops a photo" on storage.objects;
create policy "bside friend drops a photo" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'roll' and public.roll_can_upload(name));
drop policy if exists "bside developed roll is visible" on storage.objects;
create policy "bside developed roll is visible" on storage.objects for select to anon, authenticated
  using (bucket_id = 'roll' and public.roll_is_visible(name));
drop policy if exists "bside owner sees roll" on storage.objects;
create policy "bside owner sees roll" on storage.objects for select to authenticated
  using (bucket_id = 'roll' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "bside owner clears roll" on storage.objects;
create policy "bside owner clears roll" on storage.objects for delete to authenticated
  using (bucket_id = 'roll' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ───────── Song files ─────────
-- An audio file the owner picks, public once the page is published. 6 MB at most.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('songs', 'songs', true, 6291456,
        array['audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/wav','audio/x-wav','audio/webm','audio/flac'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "bside owner uploads song" on storage.objects;
create policy "bside owner uploads song" on storage.objects for insert to authenticated
  with check (bucket_id = 'songs' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "bside owner lists songs" on storage.objects;
create policy "bside owner lists songs" on storage.objects for select to authenticated
  using (bucket_id = 'songs' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "bside owner removes song" on storage.objects;
create policy "bside owner removes song" on storage.objects for delete to authenticated
  using (bucket_id = 'songs' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ───────── Limits while there is no sign-in ─────────
-- Publishing uses a Supabase anonymous sign-in, so anyone can make a page. These
-- keep a script from filling your free plan.

-- At most 60 new pages an hour, across the whole site. Change the number if you need to.
create or replace function public.guard_new_page()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Saving an existing page also passes through here, so let owners through.
  if exists (select 1 from profiles where id = new.id) then
    return new;
  end if;
  if (select count(*) from profiles where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'The site is busy. Try again in an hour.';
  end if;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists guard_new_page on public.profiles;
create trigger guard_new_page
  before insert on public.profiles
  for each row execute function public.guard_new_page();

-- You may only upload into your own folder, only once you have a page, and only so many files.
create or replace function public.owner_can_upload(bucket text, file text, most int)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select split_part(file, '/', 1) = auth.uid()::text
     and exists (select 1 from profiles where id = auth.uid())
     and (select count(*) from storage.objects where bucket_id = bucket and name like auth.uid()::text || '/%') < most;
$$;
grant execute on function public.owner_can_upload(text, text, int) to authenticated;

drop policy if exists "bside owner uploads" on storage.objects;
create policy "bside owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.owner_can_upload('photos', name, 16));
drop policy if exists "bside owner uploads song" on storage.objects;
create policy "bside owner uploads song" on storage.objects for insert to authenticated
  with check (bucket_id = 'songs' and public.owner_can_upload('songs', name, 4));

-- ═════════ Ownership: securing, names, badges, reports and the admin ═════════

alter table public.profiles add column if not exists verified           boolean not null default false;
alter table public.profiles add column if not exists verified_instagram text not null default '';
alter table public.profiles add column if not exists suspended          boolean not null default false;
alter table public.profiles add column if not exists last_active_at     timestamptz not null default now();

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
create table if not exists public.reserved_names (
  name       text primary key check (name ~ '^[a-z0-9._]{3,20}$'),
  note       text not null default '' check (char_length(note) <= 140),
  created_at timestamptz not null default now()
);
create table if not exists public.verification_requests (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  instagram  text not null check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  status     text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create table if not exists public.page_reports (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  reason     text not null default '' check (char_length(reason) <= 140),
  created_at timestamptz not null default now()
);

-- None of these can be written from the browser. Everything goes through the functions below.
alter table public.admins                enable row level security;
alter table public.reserved_names        enable row level security;
alter table public.verification_requests enable row level security;
alter table public.page_reports          enable row level security;
revoke all on public.admins, public.reserved_names, public.verification_requests, public.page_reports from anon, authenticated;
grant select on public.verification_requests to authenticated;
drop policy if exists "owner sees own request" on public.verification_requests;
create policy "owner sees own request" on public.verification_requests for select to authenticated
  using ((select auth.uid()) = profile_id);

-- "Secured" means the account has Google or an email on it, not just this browser.
create or replace function public.is_secured(who uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users where id = who and is_anonymous is false);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid()) and public.is_secured(auth.uid());
$$;

create or replace function public.page_live(page uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = page and not suspended);
$$;

-- A name is free again when its page was never secured and nothing has happened on it for 30 days.
create or replace function public.page_unused(page uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p
     where p.id = page
       and not public.is_secured(p.id)
       and not p.verified
       and not p.suspended
       and p.last_active_at < now() - interval '30 days'
       and not exists (select 1 from wall_entries w where w.profile_id = p.id and w.created_at > now() - interval '30 days')
       and not exists (select 1 from roll_photos r where r.profile_id = p.id and r.created_at > now() - interval '30 days')
  );
$$;

create or replace function public.is_reserved(wanted text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from reserved_names where name = wanted);
$$;

-- Takes the name off an unused, unsecured page. The page and everything on it stays.
create or replace function public.release_unused_name(wanted text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update profiles
     set username = 'freed.' || left(md5(id::text), 12)
   where username = wanted and public.page_unused(id);
end;
$$;

create or replace function public.name_available(wanted text)
returns boolean language sql stable security definer set search_path = public as $$
  select not public.is_reserved(wanted)
     and not exists (select 1 from profiles p where p.username = wanted and p.id is distinct from auth.uid() and not public.page_unused(p.id));
$$;

-- What an owner may not set for themselves. Admin functions and the SQL editor are not limited.
create or replace function public.protect_page()
returns trigger language plpgsql set search_path = public as $$
declare
  claiming boolean;
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    claiming := not exists (select 1 from profiles where id = new.id and username = new.username);
    new.verified := false;
    new.verified_instagram := '';
    new.suspended := false;
    new.created_at := now();
  else
    claiming := new.username <> old.username;
    new.verified := old.verified and not claiming;
    new.verified_instagram := case when claiming then '' else old.verified_instagram end;
    new.suspended := old.suspended;
    new.created_at := old.created_at;
  end if;
  new.last_active_at := now();

  if claiming then
    if public.is_reserved(new.username) then
      raise exception 'That name is reserved.';
    end if;
    perform public.release_unused_name(new.username);
  end if;
  return new;
end;
$$;

drop trigger if exists protect_page on public.profiles;
create trigger protect_page
  before insert or update on public.profiles
  for each row execute function public.protect_page();

-- The owner opening their page counts as using it.
create or replace function public.touch_page()
returns void language sql security definer set search_path = public as $$
  update profiles set last_active_at = now() where id = auth.uid();
$$;

-- ───────── Suspended pages are hidden from visitors and take no new posts ─────────

drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles for select
  using (not suspended or (select auth.uid()) = id or public.is_admin());
drop policy if exists "photos are public" on public.scrapbook_photos;
create policy "photos are public" on public.scrapbook_photos for select using (public.page_live(profile_id));
drop policy if exists "approved notes are public" on public.wall_entries;
create policy "approved notes are public" on public.wall_entries for select
  using (is_approved and (opens_at is null or opens_at <= now()) and public.page_live(profile_id));
drop policy if exists "developed photos are public" on public.roll_photos;
create policy "developed photos are public" on public.roll_photos for select
  using (is_approved and shows_at <= now() and public.page_live(profile_id));

create or replace function public.stop_posts_when_suspended()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.page_live(new.profile_id) then
    raise exception 'This page is not taking posts.';
  end if;
  return new;
end;
$$;
drop trigger if exists a_stop_suspended on public.wall_entries;
create trigger a_stop_suspended before insert on public.wall_entries
  for each row execute function public.stop_posts_when_suspended();
drop trigger if exists a_stop_suspended on public.roll_photos;
create trigger a_stop_suspended before insert on public.roll_photos
  for each row execute function public.stop_posts_when_suspended();

-- ───────── Asking for the verified badge, and reporting a page ─────────

create or replace function public.request_verification(handle text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_secured(auth.uid()) then
    raise exception 'Lock your page to Google or email first.';
  end if;
  if not exists (select 1 from profiles where id = auth.uid()) then
    raise exception 'Publish your page first.';
  end if;
  insert into verification_requests (profile_id, instagram) values (auth.uid(), handle)
  on conflict (profile_id) do update set instagram = excluded.instagram, status = 'pending', created_at = now();
end;
$$;

create or replace function public.report_page(page uuid, reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.page_live(page) then return; end if;
  if (select count(*) from page_reports where profile_id = page and created_at > now() - interval '1 day') >= 20 then return; end if;
  insert into page_reports (profile_id, reason) values (page, left(coalesce(reason, ''), 140));
end;
$$;

-- ───────── The admin. Every function checks is_admin() itself. ─────────

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only.';
  end if;
  return jsonb_build_object(
    'pages', (select count(*) from profiles),
    'posts', coalesce((
      select jsonb_agg(x) from (
        select 'note' as kind, w.id, p.username, w.author_name as author, case when w.content <> '' then w.content else 'a ' || w.entry_type end as text, w.report_count as reports
          from wall_entries w join profiles p on p.id = w.profile_id where w.report_count > 0 and not w.reviewed
        union all
        select 'photo', r.id, p.username, r.author_name, r.caption, r.report_count
          from roll_photos r join profiles p on p.id = r.profile_id where r.report_count > 0 and not r.reviewed
        order by reports desc limit 100
      ) x), '[]'::jsonb),
    'flagged', coalesce((
      select jsonb_agg(x) from (
        select p.username, count(*) as reports, (array_agg(g.reason order by g.created_at desc))[1] as reason
          from page_reports g join profiles p on p.id = g.profile_id group by p.username order by count(*) desc limit 100
      ) x), '[]'::jsonb),
    'requests', coalesce((
      select jsonb_agg(x) from (
        select p.username, v.instagram from verification_requests v join profiles p on p.id = v.profile_id
         where v.status = 'pending' order by v.created_at limit 100
      ) x), '[]'::jsonb),
    'suspended', coalesce((select jsonb_agg(username order by username) from profiles where suspended), '[]'::jsonb),
    'verified', coalesce((select jsonb_agg(username order by username) from profiles where verified), '[]'::jsonb),
    'reserved', coalesce((select jsonb_agg(name order by name) from reserved_names), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_act(action text, target text)
returns void language plpgsql security definer set search_path = public as $$
declare
  page uuid;
begin
  if not public.is_admin() then
    raise exception 'Admins only.';
  end if;

  if action = 'reserve' then
    insert into reserved_names (name) values (lower(target)) on conflict (name) do nothing;
  elsif action = 'unreserve' then
    delete from reserved_names where name = lower(target);
  elsif action = 'remove_note' then
    delete from wall_entries where id = target::uuid;
  elsif action = 'keep_note' then
    update wall_entries set reviewed = true, is_approved = true where id = target::uuid;
  elsif action = 'remove_photo' then
    delete from roll_photos where id = target::uuid;
  elsif action = 'keep_photo' then
    update roll_photos set reviewed = true, is_approved = true where id = target::uuid;
  else
    select id into page from profiles where username = lower(target);
    if page is null then
      raise exception 'No page has that name.';
    end if;
    if action = 'suspend' then
      update profiles set suspended = true where id = page;
      delete from page_reports where profile_id = page;
    elsif action = 'unsuspend' then
      update profiles set suspended = false where id = page;
    elsif action = 'dismiss' then
      delete from page_reports where profile_id = page;
    elsif action = 'approve' then
      update profiles set verified = true,
             verified_instagram = (select instagram from verification_requests where profile_id = page)
       where id = page and exists (select 1 from verification_requests where profile_id = page);
      update verification_requests set status = 'approved' where profile_id = page;
    elsif action = 'reject' then
      update verification_requests set status = 'rejected' where profile_id = page;
    elsif action = 'unverify' then
      update profiles set verified = false, verified_instagram = '' where id = page;
    elsif action = 'take_name' then
      -- For impersonators: the name is taken back and kept for its rightful owner.
      insert into reserved_names (name) values (lower(target)) on conflict (name) do nothing;
      update profiles set username = 'freed.' || left(md5(id::text), 12), verified = false, verified_instagram = '' where id = page;
    else
      raise exception 'Unknown action.';
    end if;
  end if;
end;
$$;

revoke all on function public.admin_overview(), public.admin_act(text, text), public.request_verification(text),
  public.report_page(uuid, text), public.touch_page() from public;
grant execute on function public.is_secured(uuid), public.is_admin(), public.page_live(uuid), public.page_unused(uuid),
  public.is_reserved(text), public.release_unused_name(text), public.name_available(text), public.report_page(uuid, text) to anon, authenticated;
grant execute on function public.admin_overview(), public.admin_act(text, text), public.request_verification(text), public.touch_page() to authenticated;

-- ═════════ Slam book, class chits, quiz, paper planes, visitors, birthdays ═════════

alter table public.wall_entries drop constraint if exists wall_entries_entry_type_check;
alter table public.wall_entries add constraint wall_entries_entry_type_check check (entry_type in ('note','song','doodle','slam'));
alter table public.wall_entries drop constraint if exists wall_entries_paper_style_check;
alter table public.wall_entries add constraint wall_entries_paper_style_check check (paper_style in ('scrap','ticket','postcard','chit'));
alter table public.wall_entries drop constraint if exists wall_entries_slam_filled;
alter table public.wall_entries add constraint wall_entries_slam_filled check (entry_type <> 'slam' or slam is not null);

alter table public.profiles add column if not exists birthday text not null default ''
  check (birthday = '' or birthday ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.profiles add column if not exists right_now jsonb not null default '{}'
  check (jsonb_typeof(right_now) = 'object' and octet_length(right_now::text) <= 600);
alter table public.profiles add column if not exists date_stamp boolean not null default false;
alter table public.scrapbook_photos add column if not exists taken_on date;

-- ── Visitor counter and paper planes. Kept apart so saving a page never resets them. ──
create table if not exists public.page_counts (
  profile_id   uuid primary key references public.profiles (id) on delete cascade,
  visits       bigint not null default 0,
  planes       bigint not null default 0,
  window_start timestamptz not null default now(),
  window_count int not null default 0
);
alter table public.page_counts enable row level security;
revoke all on public.page_counts from anon, authenticated;
grant select on public.page_counts to anon, authenticated;
drop policy if exists "counts are public" on public.page_counts;
create policy "counts are public" on public.page_counts for select using (public.page_live(profile_id));

create or replace function public.bump_count(page uuid, what text)
returns void language plpgsql security definer set search_path = public as $$
declare
  c page_counts%rowtype;
begin
  if what not in ('visit', 'plane') or not public.page_live(page) then return; end if;
  insert into page_counts (profile_id) values (page) on conflict (profile_id) do nothing;
  select * into c from page_counts where profile_id = page for update;
  -- At most 120 taps a minute on one page, so a script cannot run the number up quickly.
  if c.window_start < now() - interval '1 minute' then
    c.window_start := now();
    c.window_count := 0;
  end if;
  if c.window_count >= 120 then return; end if;
  update page_counts
     set visits = visits + (what = 'visit')::int,
         planes = planes + (what = 'plane')::int,
         window_start = c.window_start,
         window_count = c.window_count + 1
   where profile_id = page;
end;
$$;

-- ── Friendship quiz. The right answers never leave the database. ──
create table if not exists public.quizzes (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  questions  jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 1 and 5
                                   and octet_length(questions::text) <= 3000),
  answers    jsonb not null check (jsonb_typeof(answers) = 'array' and jsonb_array_length(answers) between 1 and 5)
);
create table if not exists public.quiz_scores (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  player     text not null check (char_length(player) between 1 and 24),
  score      int not null,
  total      int not null,
  created_at timestamptz not null default now()
);
create index if not exists quiz_scores_by_profile on public.quiz_scores (profile_id, score desc, created_at);
alter table public.quizzes     enable row level security;
alter table public.quiz_scores enable row level security;
revoke all on public.quizzes, public.quiz_scores from anon, authenticated;
grant select, insert, update, delete on public.quizzes to authenticated;
grant select, delete on public.quiz_scores to authenticated;
drop policy if exists "owner manages quiz" on public.quizzes;
create policy "owner manages quiz" on public.quizzes for all to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);
drop policy if exists "owner sees scores" on public.quiz_scores;
create policy "owner sees scores" on public.quiz_scores for select to authenticated using ((select auth.uid()) = profile_id);
drop policy if exists "owner removes scores" on public.quiz_scores;
create policy "owner removes scores" on public.quiz_scores for delete to authenticated using ((select auth.uid()) = profile_id);

create or replace function public.quiz_questions(page uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select q.questions from quizzes q where q.profile_id = page and public.page_live(page);
$$;

create or replace function public.quiz_board(page uuid)
returns table (player text, score int, total int)
language sql stable security definer set search_path = public as $$
  select s.player, s.score, s.total from quiz_scores s
   where s.profile_id = page and public.page_live(page)
   order by s.score desc, s.created_at limit 10;
$$;

create or replace function public.take_quiz(page uuid, player text, picks int[])
returns table (score int, total int)
language plpgsql security definer set search_path = public as $$
declare
  key jsonb;
  who text := left(btrim(coalesce(player, '')), 24);
  right_count int := 0;
  i int;
begin
  select q.answers into key from quizzes q where q.profile_id = page;
  if key is null or not public.page_live(page) then
    raise exception 'There is no quiz here.';
  end if;
  if coalesce(array_length(picks, 1), 0) <> jsonb_array_length(key) then
    raise exception 'Answer every question.';
  end if;
  if (select count(*) from quiz_scores s where s.profile_id = page and s.created_at > now() - interval '1 hour') >= 300 then
    raise exception 'Lots of people are playing. Try again in an hour.';
  end if;
  for i in 1 .. jsonb_array_length(key) loop
    if (key ->> (i - 1))::int = picks[i] then right_count := right_count + 1; end if;
  end loop;
  insert into quiz_scores (profile_id, player, score, total)
  values (page, case when who = '' then 'anon' else who end, right_count, jsonb_array_length(key));
  return query select right_count, jsonb_array_length(key);
end;
$$;

revoke all on function public.bump_count(uuid, text), public.quiz_questions(uuid), public.quiz_board(uuid),
  public.take_quiz(uuid, text, int[]) from public;
grant execute on function public.bump_count(uuid, text), public.quiz_questions(uuid), public.quiz_board(uuid),
  public.take_quiz(uuid, text, int[]) to anon, authenticated;

-- ───────── Up to nine photos, a grid layout and photo filters ─────────

alter table public.scrapbook_photos drop constraint if exists scrapbook_photos_position_check;
alter table public.scrapbook_photos add constraint scrapbook_photos_position_check check (position between 1 and 9);
alter table public.profiles drop constraint if exists profiles_photo_layout_check;
alter table public.profiles add constraint profiles_photo_layout_check check (photo_layout in ('polaroid','film_strip','grid'));
alter table public.profiles add column if not exists photo_filter text not null default 'warm'
  check (photo_filter in ('warm','bw','faded','none'));
update public.profiles set photo_filter = 'none' where not analog_filter and photo_filter = 'warm';

drop policy if exists "bside owner uploads" on storage.objects;
create policy "bside owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.owner_can_upload('photos', name, 40));

-- ───────── Big link buttons and tap counts ─────────

alter table public.profiles add column if not exists links jsonb not null default '[]'
  check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 50 and octet_length(links::text) <= 30000);

-- Taps on each button. Kept apart so saving a page never resets them; only the owner reads them.
create table if not exists public.link_taps (
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  link_id      text not null check (char_length(link_id) between 1 and 40),
  taps         bigint not null default 0,
  window_start timestamptz not null default now(),
  window_count int not null default 0,
  primary key (profile_id, link_id)
);
alter table public.link_taps enable row level security;
revoke all on public.link_taps from anon, authenticated;
grant select on public.link_taps to authenticated;
drop policy if exists "owner sees taps" on public.link_taps;
create policy "owner sees taps" on public.link_taps for select to authenticated using ((select auth.uid()) = profile_id);

create or replace function public.tap_link(page uuid, link text)
returns void language plpgsql security definer set search_path = public as $$
declare
  c link_taps%rowtype;
begin
  -- Your own taps are not counted, and only a link that is really on the page gets a row.
  if page = auth.uid() or not public.page_live(page) then return; end if;
  if not exists (
    select 1 from profiles p where p.id = page and (
      exists (select 1 from jsonb_array_elements(p.links) l where l ->> 'id' = link)
      or (jsonb_array_length(p.links) = 0 and link like 's-%' and p.socials ? substr(link, 3)))
  ) then return; end if;
  insert into link_taps (profile_id, link_id) values (page, link) on conflict do nothing;
  select * into c from link_taps where profile_id = page and link_id = link for update;
  -- At most 60 taps a minute on one link, so a script cannot run the number up quickly.
  if c.window_start < now() - interval '1 minute' then
    c.window_start := now();
    c.window_count := 0;
  end if;
  if c.window_count >= 60 then return; end if;
  update link_taps set taps = taps + 1, window_start = c.window_start, window_count = c.window_count + 1
   where profile_id = page and link_id = link;
end;
$$;
revoke all on function public.tap_link(uuid, text) from public;
grant execute on function public.tap_link(uuid, text) to anon, authenticated;

-- ═════════ Visit details and the admin's list of people ═════════

-- One row per device per page per day: what kind of device, never an IP address, a place or a name.
create table if not exists public.visits (
  id         bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  at         timestamptz not null default now(),
  device     text not null default '' check (char_length(device) <= 60),
  browser    text not null default '' check (char_length(browser) <= 40),
  country    text not null default '' check (country ~ '^[A-Z]{0,2}$'),
  referrer   text not null default '' check (char_length(referrer) <= 80)
);
create index if not exists visits_at on public.visits (at desc);
create index if not exists visits_page on public.visits (profile_id, at desc);
-- No policies: nobody reads or writes this from the browser except through the functions below.
alter table public.visits enable row level security;
revoke all on public.visits from anon, authenticated;

-- The country is read from the request on the server, so the page never sends a location.
create or replace function public.log_visit(page uuid, device text, browser text, referrer text)
returns void language plpgsql security definer set search_path = public as $$
declare
  headers json;
  land text;
  source text;
begin
  -- The owner's own visits are not noted.
  if not public.page_live(page) or auth.uid() = page then return; end if;
  -- At most 60 a minute on one page, so a script cannot fill the table quickly.
  if (select count(*) from visits v where v.profile_id = page and v.at > now() - interval '1 minute') >= 60 then return; end if;
  headers := coalesce(nullif(current_setting('request.headers', true), '')::json, '{}'::json);
  land := upper(coalesce(headers->>'cf-ipcountry', ''));
  if land !~ '^[A-Z]{2}$' or land = 'XX' then land := ''; end if;
  source := lower(left(coalesce(referrer, ''), 80));
  if source !~ '^[a-z0-9.-]*$' then source := ''; end if;
  insert into visits (profile_id, device, browser, country, referrer)
  values (page, left(coalesce(device, ''), 60), left(coalesce(browser, ''), 40), land, source);
end;
$$;

create or replace function public.admin_people()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only.';
  end if;
  return jsonb_build_object(
    'totals', jsonb_build_object(
      'accounts', (select count(*) from auth.users where is_anonymous is false),
      'pages', (select count(*) from profiles),
      'visits', (select coalesce(sum(c.visits), 0) from page_counts c),
      'day', (select count(*) from visits where at > now() - interval '24 hours'),
      'week', (select count(*) from visits where at > now() - interval '7 days'),
      'taps', (select coalesce(sum(l.taps), 0) from link_taps l)
    ),
    'people', coalesce((
      select jsonb_agg(x order by x.joined desc) from (
        select u.id, coalesce(u.email, '') as email, u.created_at as joined, u.last_sign_in_at as seen,
               p.username, coalesce(p.display_name, '') as name, p.last_active_at as active,
               coalesce(p.suspended, false) as suspended, coalesce(p.verified, false) as verified,
               coalesce(c.visits, 0) as visits, coalesce(c.planes, 0) as planes,
               (select coalesce(sum(l.taps), 0) from link_taps l where l.profile_id = p.id) as taps,
               (select count(*) from wall_entries w where w.profile_id = p.id) as notes,
               (select count(*) from scrapbook_photos s where s.profile_id = p.id) as photos,
               coalesce(jsonb_array_length(p.links), 0) as links
          from auth.users u
          left join profiles p on p.id = u.id
          left join page_counts c on c.profile_id = p.id
         where p.id is not null or u.is_anonymous is false
         order by u.created_at desc limit 1000
      ) x), '[]'::jsonb),
    'visits', coalesce((
      select jsonb_agg(x order by x.at desc) from (
        select v.at, p.username, v.device, v.browser, v.country, v.referrer
          from visits v join profiles p on p.id = v.profile_id order by v.at desc limit 500
      ) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(x) from (select device as name, count(*) as n from visits group by device order by count(*) desc limit 8) x), '[]'::jsonb),
    'browsers', coalesce((select jsonb_agg(x) from (select browser as name, count(*) as n from visits group by browser order by count(*) desc limit 8) x), '[]'::jsonb),
    'countries', coalesce((select jsonb_agg(x) from (select country as name, count(*) as n from visits group by country order by count(*) desc limit 8) x), '[]'::jsonb),
    'referrers', coalesce((select jsonb_agg(x) from (select referrer as name, count(*) as n from visits group by referrer order by count(*) desc limit 8) x), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.log_visit(uuid, text, text, text), public.admin_people() from public, anon, authenticated;
grant execute on function public.log_visit(uuid, text, text, text) to anon, authenticated;
grant execute on function public.admin_people() to authenticated;

-- ───────── Quiz results that show which questions were missed ─────────

-- Same rules as take_quiz, which it calls, plus right or wrong for each question. Never the answers.
create or replace function public.take_quiz_marked(page uuid, player text, picks int[])
returns table (score int, total int, marks boolean[])
language plpgsql security definer set search_path = public as $$
declare
  got record;
  key jsonb;
begin
  select * into got from public.take_quiz(page, player, picks);
  select q.answers into key from quizzes q where q.profile_id = page;
  return query select got.score, got.total, array(
    select (k.value #>> '{}')::int = picks[k.ordinality::int]
      from jsonb_array_elements(key) with ordinality as k(value, ordinality)
     order by k.ordinality);
end;
$$;
revoke all on function public.take_quiz_marked(uuid, text, int[]) from public;
grant execute on function public.take_quiz_marked(uuid, text, int[]) to anon, authenticated;

-- /make is the quick quiz maker.
insert into public.reserved_names (name, note) values ('make', 'the quiz maker') on conflict (name) do nothing;
