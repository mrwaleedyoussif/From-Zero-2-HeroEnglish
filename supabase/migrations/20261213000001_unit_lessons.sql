-- Units made of lessons (the Pathway books) replace a course's earlier units. The earlier ones
-- are archived so the work learners did on them is kept; an archived unit must therefore not
-- hold its place in the course: only one ACTIVE unit sits at each (strand, level, number).
alter table public.course_units drop constraint if exists course_units_strand_level_unit_key;
create unique index if not exists course_units_place_idx
  on public.course_units (strand, level, unit) where status = 'active';
