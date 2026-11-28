import { NextResponse } from "next/server";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/presence — "I am here", sent by every signed-in page about once a minute.
 * A plain request, not a server action: a pending action holds back the next link click.
 * `touch_presence()` only ever marks the caller's own row.
 */
const NO_STORE = { "Cache-Control": "no-store" };

export async function POST() {
  const actor = await getActor();
  if (!actor) return new NextResponse(null, { status: 401, headers: NO_STORE });
  if (!actor.viewAs) {
    const db = await createClient();
    await db.rpc("touch_presence");
  }
  return new NextResponse(null, { status: 204, headers: NO_STORE });
}
