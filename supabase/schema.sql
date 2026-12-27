-- ============================================================================
-- Bside (bside.in) — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Free-Tier forever: PostgreSQL + Supabase Auth + Supabase Storage
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text not null default '',
  avatar_url text,
  status_text text not null default '',
  timezone text not null default 'Asia/Kolkata',
  theme text not null default 'obsidian',
  monochrome_mode boolean not null default true,
  pinned_song jsonb,
  socials jsonb not null default '{}'::jsonb,
  wall_auto_approve boolean not null default true,
  created_at timestamptz not null default now(),

  constraint profiles_username_format check (
    username = lower(username)
    and char_length(username) between 3 and 20
    and username ~ '^[a-z0-9._]{3,20}$'
    and left(username, 1) <> '.'
    and right(username, 1) <> '.'
    and position('..' in username) = 0
  ),
  constraint profiles_display_name_len check (char_length(display_name) <= 40),
  constraint profiles_status_text_len check (char_length(status_text) <= 60),
  constraint profiles_theme_enum check (theme in ('obsidian', 'darkroom', 'archive'))
);

create index if not exists idx_profiles_username on public.profiles (username);

-- ----------------------------------------------------------------------------
-- 2. SCRAPBOOK PHOTOS (max 3 per profile)
-- ----------------------------------------------------------------------------
create table if not exists public.scrapbook_photos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  image_url text not null,
  caption text not null default '',
  position int not null,

  constraint scrapbook_position_range check (position between 1 and 3),
  constraint scrapbook_caption_len check (char_length(caption) <= 40),
  constraint scrapbook_unique_position unique (profile_id, position)
);

create index if not exists idx_scrapbook_profile on public.scrapbook_photos (profile_id, position);

-- ----------------------------------------------------------------------------
-- 3. WALL ENTRIES (Notes + Song Drops + Compact SVG Finger Doodles)
-- ----------------------------------------------------------------------------
create table if not exists public.wall_entries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  author_name text not null default 'anon',
  entry_type text not null default 'note',
  content text not null default '',
  song_url text,
  doodle_svg text,
  is_approved boolean not null default true,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),

  constraint wall_author_len check (char_length(author_name) between 1 and 24),
  constraint wall_type_enum check (entry_type in ('note', 'song', 'doodle')),
  constraint wall_content_len check (char_length(content) <= 200),
  constraint wall_doodle_len check (doodle_svg is null or char_length(doodle_svg) <= 8000),
  constraint wall_payload_present check (
    (entry_type = 'doodle' and doodle_svg is not null and char_length(trim(doodle_svg)) > 0)
    or (entry_type in ('note', 'song') and char_length(trim(content)) between 1 and 200)
  )
);

create index if not exists idx_wall_profile_feed
  on public.wall_entries (profile_id, is_approved, is_pinned desc, created_at desc);

-- Auto-enforce owner's approval setting & sanitize public submissions
create or replace function public.set_wall_entry_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_auto_approve boolean;
begin
  select wall_auto_approve into owner_auto_approve
  from public.profiles
  where id = new.profile_id;

  if owner_auto_approve is null then
    raise exception 'Profile does not exist';
  end if;

  -- Prevent public visitors from self-pinning or bypassing approval
  new.is_pinned := false;
  new.is_approved := owner_auto_approve;

  if new.author_name is null or char_length(trim(new.author_name)) = 0 then
    new.author_name := 'anon';
  else
    new.author_name := left(trim(new.author_name), 24);
  end if;

  new.content := trim(coalesce(new.content, ''));
  return new;
end;
$$;

drop trigger if exists trg_wall_before_insert on public.wall_entries;
create trigger trg_wall_before_insert
  before insert on public.wall_entries
  for each row
  execute function public.set_wall_entry_defaults();

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.scrapbook_photos enable row level security;
alter table public.wall_entries enable row level security;

-- PROFILES policies
create policy "Public read profiles"
  on public.profiles for select
  using (true);

create policy "Owner insert profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Owner update profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Owner delete profile"
  on public.profiles for delete
  to authenticated
  using (auth.uid() = id);

-- SCRAPBOOK PHOTOS policies
create policy "Public read scrapbook photos"
  on public.scrapbook_photos for select
  using (true);

create policy "Owner insert scrapbook photos"
  on public.scrapbook_photos for insert
  to authenticated
  with check (auth.uid() = profile_id);

create policy "Owner update scrapbook photos"
  on public.scrapbook_photos for update
  to authenticated
  using (auth.uid() = profile_id)
  with check (auth.uid() = profile_id);

create policy "Owner delete scrapbook photos"
  on public.scrapbook_photos for delete
  to authenticated
  using (auth.uid() = profile_id);

-- WALL ENTRIES policies
create policy "Public read approved wall entries"
  on public.wall_entries for select
  using (is_approved = true or auth.uid() = profile_id);

create policy "Public insert wall entries"
  on public.wall_entries for insert
  to anon, authenticated
  with check (
    entry_type in ('note', 'song', 'doodle')
    and char_length(author_name) between 1 and 24
    and char_length(content) <= 200
    and (doodle_svg is null or char_length(doodle_svg) <= 8000)
  );

create policy "Owner update wall entries"
  on public.wall_entries for update
  to authenticated
  using (auth.uid() = profile_id)
  with check (auth.uid() = profile_id);

create policy "Owner delete wall entries"
  on public.wall_entries for delete
  to authenticated
  using (auth.uid() = profile_id);

-- ----------------------------------------------------------------------------
-- 5. STORAGE BUCKET (bside-media)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'bside-media',
  'bside-media',
  true,
  524288, -- 512KB cap (client compresses under ~100KB WebP)
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do nothing;

create policy "Public read bside media"
  on storage.objects for select
  using (bucket_id = 'bside-media');

create policy "Owner upload bside media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'bside-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Owner update bside media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'bside-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Owner delete bside media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'bside-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
