-- The taker's age; writing and speaking tasks after the free placement test (optional, one of each per sitting).
-- Speaking is marked by the AI reader at once; writing is marked only after the Owner approves
-- a paid correction request (paid outside the app). Rows are written by the server only.

-- The taker's age in years (the question set follows from it: under 12, 12–17, 18+).
alter table public.free_placement_attempts
  add column age_years smallint check (age_years between 5 and 99);

alter table public.free_placement_settings
  add column writing_price numeric(6, 2) not null default 5 check (writing_price >= 0);

create table public.placement_task_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.free_placement_attempts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('writing', 'speaking')),
  task_id text not null check (task_id ~ '^PB-(WR|SP)-[A-Z0-9]+-[YTA]-[0-9]{4}$'),
  -- The learner's text, or what the browser heard them say.
  answer text not null check (char_length(answer) <= 6000),
  -- Speaking: seconds, words, words per minute, recognition confidence.
  stats jsonb not null default '{}'::jsonb,
  -- submitted (speaking not marked yet), requested (writing: waiting for the Owner),
  -- approved (paid; marking failed, can be retried), marked, declined.
  status text not null default 'submitted'
    check (status in ('submitted', 'requested', 'approved', 'marked', 'declined')),
  price numeric(6, 2),
  marks jsonb,
  tries smallint not null default 0,
  requested_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  marked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (attempt_id, kind)
);
create index placement_task_answers_status_idx on public.placement_task_answers (status, requested_at);
create index placement_task_answers_user_idx on public.placement_task_answers (user_id);

alter table public.placement_task_answers enable row level security;
create trigger set_updated_at before update on public.placement_task_answers
  for each row execute function public.set_updated_at();

-- Learners read their own; whoever manages billing reads all (to approve corrections).
create policy placement_task_answers_select on public.placement_task_answers for select to authenticated
  using (user_id = (select auth.uid()) or (select public.auth_can('billing:manage', null)));
