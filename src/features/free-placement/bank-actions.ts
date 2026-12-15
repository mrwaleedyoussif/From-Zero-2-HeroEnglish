"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, check, runAction } from "@/lib/action-result";
import { assertCanWrite } from "@/lib/auth/can";
import { platformTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { asJson } from "./attempts";
import { LEVELS } from "./levels";
import { forgetPool } from "./pool";
import { bankFileSchema, bankItemSchema, bankSetSchema, type ItemContent } from "./schema";

export interface BankLoadResult {
  saved: number;
  same: number;
  problems: string[];
}

const sha = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

async function owner() {
  const actor = await getActor();
  if (!actor) throw new ActionError("signedOut");
  await assertCanWrite(actor, "content:import", platformTarget);
  return createClient();
}

/**
 * Load one level of the placement bank that comes with the app (content/placement, made from
 * the Owner's question bank). The page calls it once per level; loading again changes nothing
 * that is already there.
 */
export async function loadBank(level: string): Promise<ActionResult<BankLoadResult>> {
  return runAction(async () => {
    const db = await owner();
    const name = z.enum(LEVELS).parse(level);
    const file = bankFileSchema.parse(
      (await import(`../../../content/placement/${name}.json`)).default,
    );
    const result: BankLoadResult = { saved: 0, same: 0, problems: [] };
    const [{ data: items }, { data: sets }] = await Promise.all([
      db.from("placement_bank_items").select("id, hash").eq("level", name),
      db.from("placement_bank_sets").select("id, hash").eq("level", name),
    ]);
    const known = new Map([...(items ?? []), ...(sets ?? [])].map((r) => [r.id, r.hash]));
    const fresh = (id: string, hash: string) => {
      if (known.get(id) !== hash) return true;
      result.same++;
      return false;
    };
    const setRows = file.sets.flatMap((raw) => {
      const parsed = bankSetSchema.safeParse(raw);
      if (!parsed.success) result.problems.push(`${name}: ${parsed.error.issues[0]?.message}`);
      if (!parsed.success) return [];
      const { id, level: lv, kind, ...content } = parsed.data;
      const hash = sha(parsed.data);
      return fresh(id, hash) ? [{ id, level: lv, kind, content: asJson(content), hash }] : [];
    });
    const itemRows = file.items.flatMap((raw) => {
      const parsed = bankItemSchema.safeParse(raw);
      if (!parsed.success) result.problems.push(`${name}: ${parsed.error.issues[0]?.message}`);
      if (!parsed.success) return [];
      const i = parsed.data;
      const hash = sha(i);
      if (!fresh(i.id, hash)) return [];
      const content: ItemContent = {
        can_do: i.can_do,
        type: i.type,
        stem: i.stem,
        options: i.options,
        answer: i.answer,
        why: i.why,
        why_ar: i.why_ar,
        notes: i.notes,
        audio: i.audio,
      };
      return [
        {
          id: i.id,
          level: name,
          skill: i.skill,
          subskill: i.subskill,
          topic: i.topic,
          age: i.age,
          est_p: i.p,
          pool: i.pool,
          set_id: i.set ?? null,
          needs_audio: Boolean(i.audio),
          content: asJson(content),
          hash,
        },
      ];
    });
    if (setRows.length) check(await db.from("placement_bank_sets").upsert(setRows));
    for (let at = 0; at < itemRows.length; at += 200)
      check(await db.from("placement_bank_items").upsert(itemRows.slice(at, at + 200)));
    result.saved = setRows.length + itemRows.length;
    if (name === LEVELS.at(-1)) {
      // The 4,000-item bank replaces the first one: its questions (ids not "PB-…") are kept for
      // the answer review of old results but never asked again.
      check(
        await db
          .from("placement_bank_items")
          .update({ status: "archived" })
          .not("id", "like", "PB-%")
          .eq("status", "active"),
      );
      await db.rpc("log_audit", {
        p_action: "content.import",
        p_target_table: "placement_bank_items",
        p_details: { source: "bundled placement bank 4000" },
      });
    }
    forgetPool();
    revalidatePath("/[locale]/owner/content", "page");
    return result;
  });
}

/** Open or close the free test, and allow or keep out the printed level-test questions. */
export async function saveFreeSettings(input: {
  open: boolean;
  levelTests: boolean;
}): Promise<ActionResult> {
  return runAction(async () => {
    const db = await owner();
    const { open, levelTests } = z
      .object({ open: z.boolean(), levelTests: z.boolean() })
      .parse(input);
    check(
      await db
        .from("free_placement_settings")
        .update({ open, level_tests: levelTests })
        .eq("id", true),
    );
    await db.rpc("log_audit", {
      p_action: "visibility.free_placement",
      p_target_table: "free_placement_settings",
      p_details: { open, level_tests: levelTests },
    });
    forgetPool();
    revalidatePath("/[locale]/owner/content", "page");
  });
}
