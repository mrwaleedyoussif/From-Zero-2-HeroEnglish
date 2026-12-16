"use server";

import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { ActionError, type ActionResult, check, runAction } from "@/lib/action-result";
import { getActor } from "@/lib/auth/session";
import { allow, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  asJson,
  currentSitting,
  DEVICE_COOKIE,
  fillQueue,
  publicQuestion,
  secondsLeft,
  SITTING_COOKIE,
} from "./attempts";
import { ageGroup, topLevelFor } from "./levels";
import { type Ended, finished, timeUp } from "./finish";
import { bankPool, freeSettings } from "./pool";
import { type PublicQuestion, startSchema } from "./schema";
import { signedUp } from "./signed";
import type { AskedItem } from "./sitting";

const DAY = 86_400;
/** A school shares one address, so the limit per address must fit whole classes at once. */
const START_IP = { max: 400, windowSec: 3600 };
const START_DEVICE = { max: 12, windowSec: 3600 };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Start a free placement test: free, for people who signed up. One sitting per browser at a time. */
export async function startFree(input: {
  length: number;
  listening?: boolean;
  /** The taker's age in years: it decides the question set (children, teenagers, adults). */
  years: number;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { length, listening, years } = startSchema.parse(input);
    const age = ageGroup(years);
    const settings = await freeSettings();
    if (!settings.open) throw new ActionError("freeClosed");
    if (!(await signedUp())) throw new ActionError("freeSignUp");
    const jar = await cookies();
    const held = jar.get(DEVICE_COOKIE)?.value ?? "";
    const device = uuid.test(held) ? held : randomUUID();
    const ok = await allow([
      { key: `free:ip:${await clientIp()}`, ...START_IP },
      { key: `free:device:${device}`, ...START_DEVICE },
    ]);
    if (!ok) throw new ActionError("rateLimited");
    const pool = await bankPool(settings.levelTests, age);
    if (pool.length === 0) throw new ActionError("freeClosed");

    const db = createAdminClient();
    // What this device was asked in its last tests: not asked again while the bank allows.
    const { data: before } = await db
      .from("free_placement_attempts")
      .select("items")
      .eq("device", device)
      .order("created_at", { ascending: false })
      .limit(4);
    const avoid = [
      ...new Set(
        (before ?? []).flatMap((b) => (b.items as unknown as AskedItem[]).map((i) => i.id)),
      ),
    ];
    const actor = await getActor();
    const top = topLevelFor(years);
    const sitting = {
      length,
      listening,
      age,
      top,
      seed: randomInt(1, 2 ** 31 - 1),
      items: [],
      avoid,
    };
    const queue = await fillQueue(sitting, pool);
    if (queue.length === 0) throw new ActionError("freeClosed");
    const secret = randomBytes(24).toString("hex");
    const { data } = check(
      await db
        .from("free_placement_attempts")
        .insert({
          secret,
          device,
          user_id: actor && !actor.viewAs ? actor.real.id : null,
          length,
          listening,
          age,
          age_years: years,
          seed: sitting.seed,
          queue: asJson(queue),
          avoid: asJson(avoid),
        })
        .select("id")
        .single(),
    );
    if (!data) throw new ActionError("failed");
    const base = {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    } as const;
    jar.set(SITTING_COOKIE, `${data.id}.${secret}`, { ...base, maxAge: 2 * DAY });
    jar.set(DEVICE_COOKIE, device, { ...base, maxAge: 365 * DAY });
  });
}

export type Step = Ended | { question: PublicQuestion };
/** A slow connection is not the taker's fault: an answer this late (seconds) still counts. */
const GRACE = 5;

/**
 * Answer the question on screen (`choice` null = "I don't know") and get the next one. The
 * server marks it; the browser is never told whether it was right until the result.
 */
export async function answerFree(n: number, choice: string | null): Promise<ActionResult<Step>> {
  return runAction(async () => {
    const s = await currentSitting();
    if (!s) throw new ActionError("freeGone");
    if (s.finishedAt) return { done: s.id };
    const left = secondsLeft(s);
    if (left < -GRACE) return timeUp(s);
    const now = s.queue[0];
    if (!now) throw new ActionError("freeGone");
    // An answer to a question that is no longer on screen (a second tab, a double press).
    if (n !== s.items.length + 1) return next(s);
    if (choice !== null && !now.order.includes(choice)) throw new ActionError("invalid");
    const { answer, ...asked } = now;
    const items: AskedItem[] = [...s.items, { ...asked, choice, right: choice === answer }];
    let queue = s.queue.slice(1);
    const settings = await freeSettings();
    if (queue.length === 0 && items.length < s.length)
      queue = await fillQueue({ ...s, items }, await bankPool(settings.levelTests, s.age));
    const over = queue.length === 0 || left <= 1;
    const { data } = check(
      await createAdminClient()
        .from("free_placement_attempts")
        .update({
          items: asJson(items),
          queue: asJson(queue),
          step: items.length,
          ...(over && finished(items, s.top)),
        })
        .eq("id", s.id)
        .eq("step", s.step)
        .is("finished_at", null)
        .select("id"),
    );
    if (!data?.length) return next((await currentSitting()) ?? s);
    return over ? { done: s.id } : next({ ...s, items, queue, step: items.length });
  });
}

async function next(s: NonNullable<Awaited<ReturnType<typeof currentSitting>>>): Promise<Step> {
  if (s.finishedAt) return { done: s.id };
  const question = await publicQuestion(s);
  if (!question) throw new ActionError("freeGone");
  return { question };
}

/** The browser's clock reached zero: end the test if the server's clock agrees. */
export async function endFree(): Promise<ActionResult<Step>> {
  return runAction(async () => {
    const s = await currentSitting();
    if (!s) throw new ActionError("freeGone");
    return secondsLeft(s) <= 2 ? timeUp(s) : next(s);
  });
}

/** The device cannot play sound: carry on without listening questions. */
export async function dropListening(): Promise<ActionResult<Step>> {
  return runAction(async () => {
    const s = await currentSitting();
    if (!s || s.finishedAt) throw new ActionError("freeGone");
    const settings = await freeSettings();
    const fresh = { ...s, listening: false };
    const queue =
      s.queue[0]?.skill === "LS"
        ? await fillQueue(fresh, await bankPool(settings.levelTests, s.age))
        : s.queue;
    check(
      await createAdminClient()
        .from("free_placement_attempts")
        .update({ listening: false, queue: asJson(queue) })
        .eq("id", s.id)
        .eq("step", s.step),
    );
    return next({ ...fresh, queue });
  });
}

/** Leave the sitting under way (to start a new one). */
export async function leaveFree(): Promise<ActionResult> {
  return runAction(async () => {
    (await cookies()).delete(SITTING_COOKIE);
  });
}
