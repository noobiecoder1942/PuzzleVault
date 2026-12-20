# PuzzleVault — Database schema

All migrations run in order against Supabase (Postgres 15).
Run via the Supabase SQL editor or `supabase db push` with the CLI.

---

## Migration 001 — puzzles

```sql
create table public.puzzles (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users(id) on delete cascade,
  title                 text not null,
  brand                 text,
  piece_count           integer,
  missing_pieces        integer not null default 0,
  missing_pieces_notes  text,
  purchase_price        numeric(10,2),
  purchase_currency     text default 'NOK'
                          check (purchase_currency in ('USD', 'INR', 'NOK', 'EUR')),
  barcode               text,
  status                text not null default 'owned'
                          check (status in ('owned', 'in_progress', 'completed')),
  image_url             text,
  total_seconds         integer not null default 0,
  completed_at          timestamptz,
  created_at            timestamptz not null default now()
);

alter table public.puzzles enable row level security;

create policy "Users can view own puzzles"
  on public.puzzles for select
  using (auth.uid() = user_id);

create policy "Users can insert own puzzles"
  on public.puzzles for insert
  with check (auth.uid() = user_id);

create policy "Users can update own puzzles"
  on public.puzzles for update
  using (auth.uid() = user_id);

create policy "Users can delete own puzzles"
  on public.puzzles for delete
  using (auth.uid() = user_id);

create index puzzles_user_id_idx on public.puzzles(user_id);
create index puzzles_status_idx  on public.puzzles(status);
```

**Field notes:**
- `piece_count` — manufacturer's original count; never modified after creation
- `missing_pieces` — number of pieces confirmed missing; default 0
- `missing_pieces_notes` — free text for details, e.g. "2 blue edge pieces, 1 corner"
- `purchase_price` — what you paid; nullable (not all puzzles are purchased by you)
- `purchase_currency` — currency of the price entry; defaults to NOK

---

## Migration 002 — tags

```sql
create table public.tags (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users(id) on delete cascade,
  name      text not null,
  color     text not null default '#888780',
  unique (user_id, name)
);

alter table public.tags enable row level security;

create policy "Users can view own tags"
  on public.tags for select
  using (auth.uid() = user_id);

create policy "Users can insert own tags"
  on public.tags for insert
  with check (auth.uid() = user_id);

create policy "Users can update own tags"
  on public.tags for update
  using (auth.uid() = user_id);

create policy "Users can delete own tags"
  on public.tags for delete
  using (auth.uid() = user_id);
```

---

## Migration 003 — puzzle_tags

```sql
create table public.puzzle_tags (
  puzzle_id   uuid not null references public.puzzles(id) on delete cascade,
  tag_id      uuid not null references public.tags(id) on delete cascade,
  primary key (puzzle_id, tag_id)
);

alter table public.puzzle_tags enable row level security;

create policy "Users can view own puzzle_tags"
  on public.puzzle_tags for select
  using (
    exists (
      select 1 from public.puzzles
      where id = puzzle_tags.puzzle_id
        and user_id = auth.uid()
    )
  );

create policy "Users can insert own puzzle_tags"
  on public.puzzle_tags for insert
  with check (
    exists (
      select 1 from public.puzzles
      where id = puzzle_tags.puzzle_id
        and user_id = auth.uid()
    )
  );

create policy "Users can delete own puzzle_tags"
  on public.puzzle_tags for delete
  using (
    exists (
      select 1 from public.puzzles
      where id = puzzle_tags.puzzle_id
        and user_id = auth.uid()
    )
  );
```

---

## Migration 004 — sessions

```sql
create table public.sessions (
  id               uuid primary key default gen_random_uuid(),
  puzzle_id        uuid not null references public.puzzles(id) on delete cascade,
  started_at       timestamptz not null default now(),
  ended_at         timestamptz,
  duration_seconds integer
);

alter table public.sessions enable row level security;

create policy "Users can view own sessions"
  on public.sessions for select
  using (
    exists (
      select 1 from public.puzzles
      where id = sessions.puzzle_id
        and user_id = auth.uid()
    )
  );

create policy "Users can insert own sessions"
  on public.sessions for insert
  with check (
    exists (
      select 1 from public.puzzles
      where id = sessions.puzzle_id
        and user_id = auth.uid()
    )
  );

create policy "Users can update own sessions"
  on public.sessions for update
  using (
    exists (
      select 1 from public.puzzles
      where id = sessions.puzzle_id
        and user_id = auth.uid()
    )
  );

create index sessions_puzzle_id_idx on public.sessions(puzzle_id);
```

---

## Migration 005 — wishlist

```sql
create table public.wishlist (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null,
  brand       text,
  piece_count integer,
  barcode     text,
  image_url   text,
  notes       text,
  added_at    timestamptz not null default now()
);

alter table public.wishlist enable row level security;

create policy "Users can view own wishlist"
  on public.wishlist for select
  using (auth.uid() = user_id);

create policy "Users can insert own wishlist"
  on public.wishlist for insert
  with check (auth.uid() = user_id);

create policy "Users can update own wishlist"
  on public.wishlist for update
  using (auth.uid() = user_id);

create policy "Users can delete own wishlist"
  on public.wishlist for delete
  using (auth.uid() = user_id);

create index wishlist_user_id_idx on public.wishlist(user_id);
```

---

## Migration 006 — profiles

Supabase Auth stores email in `auth.users`. This table holds display preferences.

```sql
create table public.profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  display_name       text,
  preferred_currency text not null default 'NOK'
                       check (preferred_currency in ('USD', 'INR', 'NOK', 'EUR')),
  updated_at         timestamptz
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can upsert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id)
  values (new.id);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

---

## Migration 007 — storage bucket

Run in Supabase SQL editor (storage schema):

```sql
insert into storage.buckets (id, name, public)
values ('puzzle-images', 'puzzle-images', false);

create policy "Users can upload own images"
  on storage.objects for insert
  with check (
    bucket_id = 'puzzle-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can view own images"
  on storage.objects for select
  using (
    bucket_id = 'puzzle-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can delete own images"
  on storage.objects for delete
  using (
    bucket_id = 'puzzle-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
```

Images are stored at path: `{user_id}/{puzzle_id}.jpg`

---

## Migration 008 — ordered barcode providers

```sql
alter table public.profiles
add column barcode_providers text[] not null
  default array['upcitemdb', 'open_food_facts']::text[];

alter table public.profiles
add constraint profiles_barcode_providers_valid
check (
  cardinality(barcode_providers) > 0
  and barcode_providers <@ array['upcitemdb', 'barcode_spider', 'open_food_facts']::text[]
);
```

Providers are attempted once each, in the order stored in `profiles.barcode_providers`.
The Barcode Spider API key remains a backend environment variable and is not stored per user.

---

## Useful queries

**Get puzzles with tags for a user:**
```sql
select
  p.*,
  coalesce(
    json_agg(
      json_build_object('id', t.id, 'name', t.name, 'color', t.color)
    ) filter (where t.id is not null),
    '[]'
  ) as tags
from public.puzzles p
left join public.puzzle_tags pt on pt.puzzle_id = p.id
left join public.tags t on t.id = pt.tag_id
where p.user_id = auth.uid()
group by p.id
order by p.created_at desc;
```

**Puzzles with missing pieces:**
```sql
select id, title, piece_count, missing_pieces, missing_pieces_notes
from public.puzzles
where user_id = auth.uid()
  and missing_pieces > 0
order by missing_pieces desc;
```

**Collection value grouped by currency:**
```sql
select
  purchase_currency,
  count(*) as puzzle_count,
  sum(purchase_price) as total_value
from public.puzzles
where user_id = auth.uid()
  and purchase_price is not null
group by purchase_currency
order by purchase_currency;
```

**Recalculate total_seconds after a session ends:**
```sql
update public.puzzles
set total_seconds = (
  select coalesce(sum(duration_seconds), 0)
  from public.sessions
  where puzzle_id = $1
    and duration_seconds is not null
)
where id = $1;
```

**Weighted random puzzle (least played first):**
```sql
select *
from public.puzzles
where user_id = auth.uid()
  and status = 'owned'
order by (total_seconds + 1) * random()
limit 1;
```
