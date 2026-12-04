"use server";

import { z } from "zod";
import { openStrands } from "@/features/units/access";
import { enterableGates } from "@/gates/access";
import { type ActionResult, ActionError, runAction } from "@/lib/action-result";
import { canSomewhere } from "@/lib/auth/can";
import { getActor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface FindHit {
  href: string;
  title: string;
  line: string;
}
export interface FindResult {
  people: FindHit[];
  units: FindHit[];
}

const LIMIT = 8;
/** Letters, digits and spaces only reach the database (no pattern or filter characters). */
const clean = (q: string) => q.replace(/[^\p{L}\p{N}\s'-]/gu, " ").trim();

/**
 * Quick find: people the person may see (by name or username) and units of the courses open
 * to them (by title). Pages are matched in the browser from the person's own menus.
 */
export async function quickFind(query: string, locale: string): Promise<ActionResult<FindResult>> {
  return runAction(async () => {
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");
    const q = clean(z.string().max(60).parse(query));
    if (q.length < 2) return { people: [], units: [] };
    const like = `%${q.replaceAll(/\s+/g, "%")}%`;
    // A person is offered only where the finder has a page for them.
    const gates = (await enterableGates(actor)).map((g) => g.key);
    const users = gates.includes("owner") && (await canSomewhere(actor, "users:view"));
    const students = gates.includes("teacher") && (await canSomewhere(actor, "students:edit"));
    const db = await createClient();
    // Row security decides who is found: people only meet those they may already see.
    const peopleRows =
      users || students
        ? ((
            await db
              .from("profiles")
              .select("id, full_name, username, kind")
              .or(`full_name.ilike.${like},username.ilike.${like}`)
              .neq("id", actor.effective.id)
              .order("full_name")
              .limit(LIMIT)
          ).data ?? [])
        : [];
    const people = peopleRows.flatMap((p) => {
      const href = users
        ? `/owner/users/${p.id}`
        : p.kind === "student"
          ? `/teacher/groups/${p.id}`
          : null;
      return href ? [{ href, title: p.full_name, line: p.username ?? p.kind }] : [];
    });

    const strands = await openStrands(actor);
    let units: FindHit[] = [];
    if (strands === null || strands.length > 0) {
      // Learners never read the table themselves: the server reads the open courses for them.
      let search = createAdminClient()
        .from("course_units")
        .select("id, strand, level, title, title_ar")
        .eq("status", "active")
        .or(`title.ilike.${like},title_ar.ilike.${like}`)
        .order("strand")
        .order("unit")
        .limit(LIMIT);
      if (strands) search = search.in("strand", strands);
      units = ((await search).data ?? []).map((u) => ({
        href: `/student/units/${u.strand}/${u.id}`,
        title: locale === "ar" && u.title_ar ? u.title_ar : u.title,
        line: `${u.strand} · ${u.level}`,
      }));
    }
    return { people, units };
  });
}
