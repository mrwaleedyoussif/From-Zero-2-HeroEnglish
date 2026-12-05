"use server";

import { z } from "zod";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite } from "@/lib/auth/can";
import { platformTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { getStorage } from "@/lib/storage";
import { findLayoutFolder } from "@/lib/storage/layout";
import { createAdminClient } from "@/lib/supabase/admin";
import { synthesize, ttsCredits, ttsReady, ttsVoice } from "@/lib/tts";
import { cost, KINDS, type Kind, type Recording, recordingsOf, type Spoken } from "./recordings";

/** One request records at most this much, so it ends well inside the time a request may take. */
const STEP_FILES = 4;
const STEP_CHARS = 900;
const FOLDER = "audio/units";

async function allowed() {
  const actor = await getActor();
  if (!actor) throw new ActionError("signedOut");
  await assertCanWrite(actor, "content:import", platformTarget);
  if (!ttsReady()) throw new ActionError("ttsOff");
}

type Admin = ReturnType<typeof createAdminClient>;

/** Of these recordings, the ones that have no file yet. */
async function missing(admin: Admin, items: Recording[]): Promise<Recording[]> {
  const have = new Set<string>();
  for (let i = 0; i < items.length; i += 100) {
    const { data, error } = await admin
      .from("media_assets")
      .select("file_name")
      .in(
        "file_name",
        items.slice(i, i + 100).map((r) => `${r.id}.mp3`),
      )
      .eq("status", "active");
    if (error) throw new ActionError("failed");
    for (const m of data ?? []) have.add(m.file_name);
  }
  return items.filter((r) => !have.has(`${r.id}.mp3`));
}

export interface RecordingJob {
  unit: string;
  kind: Kind;
  files: number;
  credits: number;
}

/**
 * What is still to record, most useful first (words, shadowing, speaking, listening, texts),
 * with the credits each part costs and the credits left on the recording account.
 */
export async function recordingsToMake(): Promise<
  ActionResult<{ jobs: RecordingJob[]; left: number | null; made: number }>
> {
  return runAction(async () => {
    await allowed();
    const admin = createAdminClient();
    // Every active unit, read in pages (one request returns 1000 rows at most).
    const units: { id: string; content: unknown }[] = [];
    for (let from = 0; from < 20_000; from += 500) {
      const { data, error } = await admin
        .from("course_units")
        .select("id, content")
        .eq("status", "active")
        .order("id")
        .range(from, from + 499);
      if (error) throw new ActionError("failed");
      units.push(...(data ?? []));
      if ((data ?? []).length < 500) break;
    }
    const all = units.flatMap((u) =>
      recordingsOf({ ...(u.content as unknown as Spoken), id: u.id }).map((r) => ({
        ...r,
        unit: u.id,
      })),
    );
    const todo = new Set((await missing(admin, all)).map((r) => r.id));
    const jobs = new Map<string, RecordingJob>();
    for (const r of all) {
      if (!todo.has(r.id)) continue;
      const key = `${KINDS.indexOf(r.kind)}:${r.unit}`;
      const job = jobs.get(key) ?? { unit: r.unit, kind: r.kind, files: 0, credits: 0 };
      job.files++;
      job.credits += r.text.length;
      jobs.set(key, job);
    }
    const order = [...jobs.entries()].sort(([a], [b]) => a.localeCompare(b));
    return {
      jobs: order.map(([, job]) => job),
      left: await ttsCredits(),
      // Recordings the app already has a file for (they are never made again).
      made: all.length - todo.size,
    };
  });
}

const input = z.object({
  unit: z.string().regex(/^[A-Z0-9-]{3,40}$/),
  kind: z.enum(KINDS),
  budget: z.number().int().min(0).max(2_000_000),
});

/**
 * Record a few of one unit's missing files of one kind and save them in Drive
 * 02_Media/audio/units as "<id>.mp3". Never spends more than `budget` credits; a text longer
 * than the budget left is not started.
 */
export async function recordUnit(
  raw: z.input<typeof input>,
): Promise<ActionResult<{ made: number; credits: number; left: number; outOfBudget: boolean }>> {
  return runAction(async () => {
    await allowed();
    const { unit: unitId, kind, budget } = input.parse(raw);
    const admin = createAdminClient();
    const { data: unit } = await admin
      .from("course_units")
      .select("content")
      .eq("id", unitId)
      .eq("status", "active")
      .maybeSingle();
    if (!unit) throw new ActionError("notFound");
    const wanted = recordingsOf({ ...(unit.content as unknown as Spoken), id: unitId });
    const todo = await missing(
      admin,
      wanted.filter((r) => r.kind === kind),
    );
    const batch: Recording[] = [];
    for (const r of todo) {
      if (
        batch.length >= STEP_FILES ||
        (batch.length > 0 && cost(batch) + r.text.length > STEP_CHARS)
      )
        break;
      if (cost(batch) + r.text.length > budget) break;
      batch.push(r);
    }
    if (batch.length === 0)
      return { made: 0, credits: 0, left: todo.length, outOfBudget: todo.length > 0 };

    const storage = await getStorage();
    const media = await findLayoutFolder(storage, "02_Media");
    if (!media) throw new ActionError("failed");
    let folder = media;
    for (const name of FOLDER.split("/")) folder = (await storage.ensureFolder(folder, name)).id;

    let made = 0;
    let credits = 0;
    for (const r of batch) {
      const spoken = await synthesize(r.text, ttsVoice(r.gender, r.slot));
      if ("error" in spoken) {
        if (made === 0) throw new ActionError(spoken.error);
        break; // keep what was made; the next request reports the problem
      }
      credits += r.text.length;
      const file = await storage.upload(folder, `${r.id}.mp3`, "audio/mpeg", spoken.audio);
      const { error } = await admin.from("media_assets").upsert(
        {
          file_name: file.name,
          drive_file_id: file.id,
          mime_type: "audio/mpeg",
          size_bytes: spoken.audio.length,
          folder: FOLDER,
          drive_modified_at: file.modifiedTime,
          status: "active",
          last_seen_at: new Date().toISOString(),
        },
        { onConflict: "file_name" },
      );
      if (error) throw new ActionError("failed");
      made++;
    }
    return { made, credits, left: todo.length - made, outOfBudget: false };
  });
}
