"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mockSchema } from "@/features/mocks/schema";
import type { UnitsImportResult } from "@/features/units/import";
import { saveMocks } from "@/features/units/save-mocks";
import { saveUnits } from "@/features/units/save-units";
import { unitSchema } from "@/features/units/schema";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite } from "@/lib/auth/can";
import { platformTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { MAP_KEYS, type MapPack } from "./pack";
import { packToMocks, packToUnits } from "./to-units";

/**
 * Load one subject and grade of the MAP Growth practice that comes with the app (the Owner's
 * material from the earlier app, in content/map): its practice units and its five practice
 * tests. The page calls it once per file; loading again changes nothing that is already there.
 */
export async function loadMapPack(key: string): Promise<ActionResult<UnitsImportResult>> {
  return runAction(async () => {
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");
    await assertCanWrite(actor, "content:import", platformTarget);
    const name = z.enum(MAP_KEYS as [string, ...string[]]).parse(key);
    const pack = (await import(`../../../content/map/${name}.json`)).default as MapPack;
    const result: UnitsImportResult = { imported: 0, unchanged: 0, issues: [] };
    const problem = (file: string, message: string) => result.issues.push({ file, message });
    const units = packToUnits(pack).flatMap((doc) => {
      const parsed = unitSchema.safeParse(doc);
      if (!parsed.success) problem(name, parsed.error.issues[0]?.message ?? "invalid unit");
      return parsed.success ? [parsed.data] : [];
    });
    const mocks = packToMocks(pack).flatMap((doc) => {
      const parsed = mockSchema.safeParse(doc);
      if (!parsed.success) problem(name, parsed.error.issues[0]?.message ?? "invalid test");
      return parsed.success ? [parsed.data] : [];
    });
    const db = await createClient();
    result.imported =
      (await saveUnits(db, units, result, problem)) + (await saveMocks(db, mocks, result));
    revalidatePath("/[locale]/owner/content", "page");
    return result;
  });
}
