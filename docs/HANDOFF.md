# Handoff — still open

Read `docs/PROGRESS.md` first; this file lists only work that is not finished.
The Owner runs SQL himself in the Supabase SQL Editor (live project). Never run it against live.

## 1. Clear the school users (Owner asked; not done yet)
- Owner's choice: delete **students + staff** of every school; **keep** schools, classes,
  grades, years, the Owner, platform-role holders and general learners (school `GENERAL`).
- Script: `docs/sql/clear-school-users.sql` (one statement; writes an `audit_log` row per school).
- Live result so far: `accounts_deleted 0, schools_logged 0` — nothing matched, cause unknown.
- Next step: Owner runs the read-only `docs/sql/who-is-left.sql` and shares the result
  (people per school and kind, and how many hold a platform role). Then explain why nothing
  matched and, if needed, adjust the delete. Ask before including general learners or
  platform-role holders — the Owner chose to keep them.
- Tested locally (demo data): deleted 26, logged 1, schools and classes kept.

## 2. Sign-in rules now live (for context)
- Email sign-in: only the Owner and Andalus staff with `@as.edu.sa`
  (switch: visibility key `feature.emailRule`).
- Everyone else: app-made username + 8-character password. Usernames come from the English
  name (`sara.k`, then `sara.k482`); no Arabic usernames (Arabic-only names → `as24517`).
