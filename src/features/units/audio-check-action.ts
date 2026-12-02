"use server";

import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite } from "@/lib/auth/can";
import { platformTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { getStorage, StorageNotConnectedError } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";

export interface AudioCheck {
  /** ok = every file tried can be played; none = no recordings are registered. */
  result: "ok" | "none" | "notConnected" | "someFail" | "allFail";
  /** Recordings registered in the app. */
  total: number;
  tried: number;
  failed: string[];
  /** What Drive answered for the first file that failed. */
  detail?: string;
}

const SAMPLE = 8;

/**
 * Owner: try to read the start of a few recordings from Drive, exactly as the pages do when a
 * learner presses a sound button, and say plainly what is wrong when they cannot be read.
 */
export async function checkAudio(): Promise<ActionResult<AudioCheck>> {
  return runAction(async () => {
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");
    await assertCanWrite(actor, "content:import", platformTarget);
    const admin = createAdminClient();
    const audio = () =>
      admin
        .from("media_assets")
        .select("id", { count: "exact", head: true })
        .eq("status", "active");
    const { count } = await audio().like("mime_type", "audio/%");
    // The newest and the oldest, so both a fresh import and an old one are tried.
    const pick = (ascending: boolean) =>
      admin
        .from("media_assets")
        .select("file_name, drive_file_id")
        .eq("status", "active")
        .ilike("file_name", "%.mp3")
        .order("created_at", { ascending })
        .limit(SAMPLE / 2);
    const [{ data: old }, { data: fresh }] = await Promise.all([pick(true), pick(false)]);
    const files = [
      ...new Map([...(old ?? []), ...(fresh ?? [])].map((f) => [f.drive_file_id, f])).values(),
    ];
    const out: AudioCheck = { result: "ok", total: count ?? 0, tried: files.length, failed: [] };
    if (files.length === 0) return { ...out, result: "none" };
    let storage;
    try {
      storage = await getStorage();
    } catch (e) {
      if (e instanceof StorageNotConnectedError) return { ...out, result: "notConnected" };
      throw e;
    }
    for (const f of files) {
      try {
        const got = await storage.stream(f.drive_file_id, "bytes=0-63");
        await got.body.cancel();
      } catch (e) {
        out.failed.push(f.file_name);
        const cause = e instanceof Error && e.cause instanceof Error ? e.cause : e;
        out.detail ??= (cause instanceof Error ? cause.message : String(cause)).slice(0, 200);
      }
    }
    if (out.failed.length) out.result = out.failed.length === files.length ? "allFail" : "someFail";
    return out;
  });
}
