import "server-only";
import { type Mock, type MockQuestion, mockSchema } from "@/features/mocks/schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { levelOf, type PoolItem, startLevel } from "./adaptive";
import { MAP_GRADES, MAP_STRAND, type MapPack, type MapSubject } from "./pack";
import { packToMocks } from "./to-units";

type Text = { title: string; paragraphs: string[] };
export interface Pool {
  items: PoolItem[];
  /** Where a learner of each grade starts: the middle level of that grade's own questions. */
  start: Map<number, number>;
  question: Map<string, MockQuestion>;
  text: Map<string, Text | undefined>;
}

const KEEP_MS = 10 * 60_000;
const kept = new Map<string, { at: number; pool: Promise<Pool> }>();
const gradeOf = (examId: string) => Number(/-G(\d)-/.exec(examId)?.[1]);

/** Bands of the practice tests that come with the app, for tests saved before bands were kept. */
async function bundledBands(subject: MapSubject, grade: number): Promise<Map<string, string>> {
  const pack = (await import(`../../../content/map/${subject}_${grade}.json`)).default as MapPack;
  const out = new Map<string, string>();
  for (const doc of packToMocks(pack) as Mock[])
    for (const s of doc.sections)
      for (const g of s.groups) for (const q of g.questions) if (q.band) out.set(q.id, q.band);
  return out;
}

async function build(subject: MapSubject): Promise<Pool> {
  const { data } = await createAdminClient()
    .from("mock_exams")
    .select("id, content")
    .eq("status", "active")
    .like("id", `MAP-${MAP_STRAND[subject][1]}-G%`)
    .order("id");
  const pool: Pool = { items: [], start: new Map(), question: new Map(), text: new Map() };
  const own = new Map<number, number[]>();
  const spare = new Map<number, Map<string, string>>();
  for (const row of data ?? []) {
    const mock = mockSchema.safeParse(row.content);
    if (!mock.success) continue;
    const g = gradeOf(row.id);
    for (const group of mock.data.sections.flatMap((s) => s.groups))
      for (const q of group.questions) {
        // The second half of a two-part question means nothing without the first.
        if (q.stem.startsWith("Part B:")) continue;
        let band = q.band;
        if (!band) {
          if (!spare.has(g)) spare.set(g, await bundledBands(subject, g).catch(() => new Map()));
          band = spare.get(g)?.get(q.id);
        }
        const level = levelOf(band);
        if (level === null) continue;
        pool.items.push({ id: q.id, level, goal: q.goal ?? "", group: group.id });
        pool.question.set(q.id, q);
        pool.text.set(q.id, group.text);
        own.set(g, [...(own.get(g) ?? []), level]);
      }
  }
  const all = startLevel(pool.items.map((p) => p.level));
  for (const g of MAP_GRADES) pool.start.set(g, own.has(g) ? startLevel(own.get(g) ?? []) : all);
  return pool;
}

/**
 * The questions an adaptive test of one subject draws from: every grade's practice tests, each
 * question with its level, so a strong learner can climb past their grade and a weak one can
 * step below it. Kept for ten minutes.
 */
export function adaptivePool(subject: MapSubject): Promise<Pool> {
  const hit = kept.get(subject);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.pool;
  const pool = build(subject);
  kept.set(subject, { at: Date.now(), pool });
  pool.then((p) => p.items.length === 0 && kept.delete(subject)).catch(() => kept.delete(subject));
  return pool;
}
