-- MAP Growth practice tests are kept with the mock exams, beside STEP's ("M01"…): their ids
-- name the subject, grade and test ("MAP-R-G3-A"). Nothing else about the table changes.
alter table public.mock_exams drop constraint mock_exams_id_check;
alter table public.mock_exams
  add constraint mock_exams_id_check check (id ~ '^(M[0-9]{2}|MAP-[RL]-G[0-9]-[A-E])$');
