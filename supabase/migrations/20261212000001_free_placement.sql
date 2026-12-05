-- The free placement test: anyone takes it without an account. The Owner's question bank
-- (3,700 multiple-choice questions, A1 to C2, six skills) is kept here with its answer keys.
-- Visitors never read these tables: the server (service role) chooses each question, sends
-- it without its key and marks the answer.
create table public.placement_bank_items (
  id text primary key check (id ~ '^[A-C][12]P?-[A-Z]{2}-[0-9]{4}$'),
  level text not null check (level in ('A1','A1P','A2','A2P','B1','B1P','B2','B2P','C1','C2')),
  skill text not null check (skill in ('GR','VO','RD','LS','WR','SP')),
  subskill text not null,
  topic text not null default '',
  -- The share of learners at this level expected to answer it right (0–1), from the bank.
  est_p numeric(3,2) not null check (est_p > 0 and est_p < 1),
  -- practice | placement | level_test (the printed level tests; kept out unless the Owner allows).
  pool text not null check (pool in ('practice', 'placement', 'level_test')),
  set_id text,
  -- Needs a recording (sounds, stress, intonation): not asked until recordings exist.
  needs_audio boolean not null default false,
  -- { can_do, type, stem, options: [{ oid, text }], answer, why, why_ar, notes?, audio? }
  content jsonb not null,
  hash text not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index placement_bank_items_pick_idx on public.placement_bank_items (level, skill);

-- Reading passages and listening scripts that several questions share.
create table public.placement_bank_sets (
  id text primary key check (id ~ '^[A-C][12]P?-(RT|AS)-[0-9]{2}$'),
  level text not null,
  kind text not null check (kind in ('passage', 'script')),
  -- { title?, genre, topic, text, plays?, wpm?, speakers?: [{ tag, name, voice }] }
  content jsonb not null,
  hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One sitting. `items` holds what was asked, in order, with the order the options were shown
-- in and the answer given; `queue` holds the question on screen (and its partner, when two
-- questions share a text). `step` guards against two answers to one question.
create table public.free_placement_attempts (
  id uuid primary key default gen_random_uuid(),
  secret text not null,
  device uuid not null,
  user_id uuid references public.profiles (id) on delete set null,
  length smallint not null check (length between 60 and 150),
  listening boolean not null default true,
  seed integer not null,
  step smallint not null default 0,
  items jsonb not null default '[]'::jsonb,
  queue jsonb not null default '[]'::jsonb,
  avoid jsonb not null default '[]'::jsonb,
  finished_at timestamptz,
  level text,
  score smallint,
  result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index free_placement_device_idx on public.free_placement_attempts (device, created_at desc);
create index free_placement_user_idx on public.free_placement_attempts (user_id) where user_id is not null;
create index free_placement_created_idx on public.free_placement_attempts (created_at);

-- One row of settings: whether the test is open, and whether it may use the level-test pool.
create table public.free_placement_settings (
  id boolean primary key default true check (id),
  open boolean not null default true,
  level_tests boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.free_placement_settings (id) values (true);

alter table public.placement_bank_items enable row level security;
alter table public.placement_bank_sets enable row level security;
alter table public.free_placement_attempts enable row level security;
alter table public.free_placement_settings enable row level security;
create trigger set_updated_at before update on public.placement_bank_items
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.placement_bank_sets
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.free_placement_attempts
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.free_placement_settings
  for each row execute function public.set_updated_at();

-- The bank holds answer keys: staff who may see content read it, importers write it.
create policy placement_bank_items_select on public.placement_bank_items for select to authenticated
  using (public.auth_holds('content:view'));
create policy placement_bank_items_write on public.placement_bank_items for all to authenticated
  using (public.auth_can('content:import', null)) with check (public.auth_can('content:import', null));
create policy placement_bank_sets_select on public.placement_bank_sets for select to authenticated
  using (public.auth_holds('content:view'));
create policy placement_bank_sets_write on public.placement_bank_sets for all to authenticated
  using (public.auth_can('content:import', null)) with check (public.auth_can('content:import', null));

-- Sittings are written by the server only. Signed-in people read their own; staff read those
-- of the learners they may see. Visitors without an account go through the server.
create policy free_placement_select on public.free_placement_attempts for select to authenticated
  using (user_id = auth.uid() or public.auth_can_user('students:view', user_id));

create policy free_placement_settings_select on public.free_placement_settings for select to authenticated
  using (public.auth_holds('content:view'));
create policy free_placement_settings_write on public.free_placement_settings for update to authenticated
  using (public.auth_can('content:import', null)) with check (public.auth_can('content:import', null));
