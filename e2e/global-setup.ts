import { execFileSync } from "node:child_process";

/**
 * Before the browser tests: the placement test is switched off by default (registry,
 * module.placement); the tests that use it need it on, as the Owner would switch it on.
 * Open sign-up and "placement test first" are on by default; most tests expect the Owner's
 * approval and demo students without a level, so they are switched off here, and
 * placement-first.spec.ts switches them on for itself.
 */
export default function globalSetup() {
  const db =
    process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
  try {
    execFileSync("psql", [
      db,
      "-qc",
      `insert into public.visibility_rules (target_key, subject_type, subject_id, effect, note)
       select 'module.placement', 'plan', p.id, 'show', 'e2e: placement test on'
       from public.plans p where p.key = 'free'
       and not exists (select 1 from public.visibility_rules where target_key = 'module.placement')`,
    ]);
    for (const key of [
      "feature.learnerOpenSignup",
      "feature.placementFirst",
      "feature.placementApproval",
      // The demo staff sign in by email; email-rule.spec.ts switches the rule on for itself.
      "feature.emailRule",
    ])
      execFileSync("psql", [
        db,
        "-qc",
        `insert into public.visibility_rules (target_key, subject_type, subject_id, effect, note)
         select '${key}', 'plan', p.id, 'hide', 'e2e: off'
         from public.plans p where p.key = 'free'
         and not exists (select 1 from public.visibility_rules where target_key = '${key}')`,
      ]);
  } catch {
    // No local database (e.g. smoke tests against a deployed site): nothing to switch on.
  }
}
