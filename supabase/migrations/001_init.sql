-- ============================================================
-- 올해의 12칸 — Initial schema
-- ============================================================

-- 1. albums
create table if not exists albums (
  id         uuid primary key default gen_random_uuid(),
  owner_id   text        not null,
  owner_name varchar(8)  not null,
  code       varchar(8)  unique not null,
  year       int         not null default 2026,
  created_at timestamptz not null default now(),

  unique (owner_id, year)
);

-- 2. slots
create table if not exists slots (
  id             uuid primary key default gen_random_uuid(),
  album_id       uuid        not null references albums(id) on delete cascade,
  month          int         not null check (month between 1 and 12),
  author_type    text        not null check (author_type in ('owner', 'friend')),
  friend_name    varchar(8),
  caption        varchar(12),
  image_path     text,
  status         text        not null default 'reserved'
                             check (status in ('reserved', 'filled', 'hidden')),
  device_id      text,
  reserved_until timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  unique (album_id, month)
);

-- partial unique: one friend device → one slot per album
create unique index slots_album_device_friend_unique
  on slots (album_id, device_id)
  where author_type = 'friend' and status != 'hidden';

-- 3. generations
create table if not exists generations (
  id          uuid primary key default gen_random_uuid(),
  album_id    uuid references albums(id) on delete cascade,
  month       int,
  owner_id    text,
  device_id   text,
  status      text not null default 'pending'
              check (status in ('pending', 'done', 'failed', 'rejected')),
  result_path text,
  error       text,
  created_at  timestamptz not null default now()
);

-- 4. events (analytics)
create table if not exists events (
  id         uuid primary key default gen_random_uuid(),
  name       text        not null,
  album_id   uuid,
  device_id  text,
  props      jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- Row-Level Security
-- ============================================================

alter table albums      enable row level security;
alter table slots       enable row level security;
alter table generations enable row level security;
alter table events      enable row level security;

-- Service role bypasses RLS automatically.

-- albums: anyone can read by code
create policy "albums_select_by_code" on albums
  for select using (true);

-- albums: owner can insert their own
create policy "albums_insert_owner" on albums
  for insert with check (auth.uid()::text = owner_id);

-- albums: owner can update their own
create policy "albums_update_owner" on albums
  for update using (auth.uid()::text = owner_id);

-- slots: anyone can read filled slots
create policy "slots_select_filled" on slots
  for select using (status = 'filled');

-- slots: owner can read all slots (including hidden)
create policy "slots_select_owner" on slots
  for select using (
    exists (
      select 1 from albums
      where albums.id = slots.album_id
        and albums.owner_id = auth.uid()::text
    )
  );

-- slots: insert/update/delete handled via service role (server API)
-- No direct client writes needed.

-- generations: read own
create policy "generations_select_own" on generations
  for select using (
    owner_id = auth.uid()::text or device_id is not null
  );

-- events: insert only (analytics)
create policy "events_insert" on events
  for insert with check (true);

-- ============================================================
-- Storage bucket for drawings
-- ============================================================
insert into storage.buckets (id, name, public)
values ('drawings', 'drawings', true)
on conflict (id) do nothing;

-- Allow public read on drawings bucket
create policy "drawings_public_read" on storage.objects
  for select using (bucket_id = 'drawings');

-- Allow service role to insert (handled automatically)
