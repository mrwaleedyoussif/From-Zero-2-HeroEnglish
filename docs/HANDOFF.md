# Handoff — still open

Read `docs/PROGRESS.md` first; this file lists only work that is not finished.
The Owner runs SQL himself in the Supabase SQL Editor (live project). Never run it against live.

## 1. Clear the school users — done
- `who-is-left.sql` showed no school accounts left (only 2 platform staff and 14 general learners),
  so the live school users were already gone. The Owner's second platform account was removed too.
- Scripts kept for later: `docs/sql/clear-school-users.sql`, `docs/sql/who-is-left.sql`.

## 2. Sign-in rules (for context)
- One form on `/` for everyone; `/login`, `/student-login` and `/learner` only redirect there.
- Email sign-in: only the Owner and Andalus staff with `@as.edu.sa`
  (switch: visibility key `feature.emailRule`).
- Everyone else: app-made username + 8-character password. Usernames come from the English
  name (`sara.k`, then `sara.k482`); no Arabic usernames (Arabic-only names → `as24517`).
