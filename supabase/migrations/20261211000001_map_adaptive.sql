-- The adaptive MAP practice test: one question at a time, harder after a right answer and
-- easier after a wrong one. A sitting keeps the questions asked, in order, with the level
-- (RIT band) of each and whether it was answered right; the server chooses every next
-- question and marks every answer, so learners never see a key.
create table public.map_adaptive_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  school_id uuid references public.schools (id) on delete cascade,
  subject text not null check (subject in ('reading', 'language')),
  grade smallint not null check (grade between 3 and 9),
  -- [{ "id": "MAP-R-G5-A-Q07", "level": 5, "goal": "LT", "choice": "b", "right": true }, …]
  items jsonb not null default '[]'::jsonb,
  -- The question on screen now; null once the sitting is finished.
  current text,
  finished_at timestamptz,
  rit smallint,
  score smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index map_adaptive_student_idx
  on public.map_adaptive_attempts (student_id, subject, grade, created_at desc);
create index map_adaptive_school_idx on public.map_adaptive_attempts (school_id);

alter table public.map_adaptive_attempts enable row level security;
create trigger set_updated_at before update on public.map_adaptive_attempts
  for each row execute function public.set_updated_at();

-- Written by the server only; people read their own, staff the learners they may see.
create policy map_adaptive_select on public.map_adaptive_attempts for select to authenticated
  using (student_id = auth.uid() or public.auth_can_user('students:view', student_id));
