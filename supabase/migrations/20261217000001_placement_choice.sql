-- The level a learner chose after the free placement test. Null = they took the suggested
-- level (the test's own `level`). Written only by the server (service role) after checking the
-- attempt is the learner's own; RLS stays closed to clients.
alter table public.free_placement_attempts
  add column chosen_level text
  check (chosen_level in ('A1', 'A1+', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'));
