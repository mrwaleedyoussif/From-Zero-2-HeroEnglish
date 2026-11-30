import { type GuideItem, type GuideKey, keysByPart, readItems } from "./items";

/** One lesson of a Phonics guide (sections A–L), as the learner's parts need it. */
export interface GuideLesson {
  n: number;
  /** "PH-L02-U1-LS1". */
  id: string;
  title: string;
  objectives: { en: string; ar: string }[];
  words: {
    word: string;
    ipa?: string;
    pos?: string;
    definition?: string;
    arabic?: string;
    example?: string;
  }[];
  explanation: { en: string; ar?: string };
  examples: string[];
  /** "✗ … → ✓ …" lines, each followed by its tip in English and Arabic. */
  mistakes: string[];
  stages: GuideStage[];
  exit: (GuideItem & { key?: GuideKey })[];
  /** Lesson 4's decodable text (or a higher level's reading text). */
  story?: { id: string; title: string; paragraphs: string[] };
  game?: { title: string; lines: string[] };
}
export interface GuideStage {
  n: number;
  title: string;
  instruction: { en: string; ar?: string };
  items: (GuideItem & { key?: GuideKey })[];
}

const SECTION = /^([A-L])\. (.+)$/;
const STAGE = /^Stage (\d) · (.+)$/;
const ARABIC = /[؀-ۿ]/;
const WORD = /^(.+?)\s+(\/[^/]+\/)\s+·\s+(.+)$/;

const afterPrefix = (line: string | undefined, prefix: RegExp) =>
  line && prefix.test(line) ? line.replace(prefix, "").trim() : undefined;

export function readLesson(raw: readonly string[], n: number): GuideLesson | null {
  const lines = raw.map((l) => l.trim());
  const id = /\b(PH-L\d{2}-U\d-LS\d)\b/.exec(lines[0] ?? "")?.[1];
  const title = lines.slice(1).find(Boolean);
  if (!id || !title) return null;
  const sections = new Map<string, { raw: string[]; lines: string[] }>();
  let current: { raw: string[]; lines: string[] } | null = null;
  raw.forEach((r, i) => {
    const s = SECTION.exec(lines[i] ?? "");
    if (s && /^\s{2}|^[A-L]\. /.test(r) && !/^\d/.test(lines[i] ?? "")) {
      current = { raw: [], lines: [] };
      sections.set(s[1] ?? "", current);
      if (s[1] === "H") current.lines.push(s[2] ?? "");
      return;
    }
    current?.raw.push(r);
    current?.lines.push(lines[i] ?? "");
  });
  const part = (k: string) => sections.get(k) ?? { raw: [], lines: [] };
  const lesson: GuideLesson = {
    n,
    id,
    title,
    objectives: readObjectives(part("B").lines),
    words: readWords(part("C").lines),
    ...readExplanation(part("D").lines),
    stages: readStages(part("G").raw),
    exit: readItems(part("I").raw),
    story: readStory(part("L").lines),
    game: readGame(part("H").lines),
  };
  const keys = keysByPart(part("J").raw, (l) =>
    STAGE.test(l) ? `S${STAGE.exec(l)?.[1]}` : /^Exit quiz$/.test(l) ? "X" : null,
  );
  for (const s of lesson.stages) attach(s.items, keys.get(`S${s.n}`));
  attach(lesson.exit, keys.get("X"));
  return lesson;
}

/** Keys are listed in the items' order. */
function attach(items: (GuideItem & { key?: GuideKey })[], keys: GuideKey[] = []) {
  items.forEach((item, i) => {
    item.key = keys[i];
  });
}

/** The "I can" statements (☆), each with the Arabic line after it. */
function readObjectives(lines: readonly string[]) {
  const cans = lines.filter((l) => l.startsWith("☆")).map((l) => l.replace(/^☆\s*/, ""));
  const arabic = lines.filter((l) => ARABIC.test(l) && /^أستطيع/.test(l));
  return cans.map((en, i) => ({ en, ar: arabic[i] ?? en }));
}

function readWords(lines: readonly string[]) {
  const out: GuideLesson["words"] = [];
  lines.forEach((l, i) => {
    const w = WORD.exec(l);
    if (!w) return;
    const next = lines.slice(i + 1, i + 7);
    const find = (p: RegExp) =>
      afterPrefix(
        next.find((x) => p.test(x)),
        p,
      );
    out.push({
      word: (w[1] ?? "").trim(),
      ipa: w[2],
      pos: w[3]?.trim(),
      definition: find(/^Meaning:\s*/),
      arabic: find(/^المعنى بالعربية:\s*/),
      example: find(/^Example:\s*/),
    });
  });
  return out;
}

function readExplanation(lines: readonly string[]) {
  const text = lines.filter(Boolean);
  const examplesAt = text.findIndex((l) => /^Examples \(\d+\)$/.test(l));
  const mistakesAt = text.findIndex((l) => /^Common Arab-learner mistakes$/.test(l));
  const arabicAt = text.findIndex((l) => /^Arabic explanation box\b/.test(l));
  const end = (i: number) => (i < 0 ? text.length : i);
  return {
    explanation: {
      en: text.slice(0, end(examplesAt)).join(" "),
      ar: arabicAt >= 0 ? text.slice(arabicAt + 1).join(" ") || undefined : undefined,
    },
    examples: examplesAt >= 0 ? text.slice(examplesAt + 1, end(mistakesAt)) : [],
    mistakes:
      mistakesAt >= 0
        ? text.slice(mistakesAt + 1, end(arabicAt)).map((l) => l.replace(/\s{2,}/g, " "))
        : [],
  };
}

function readStages(raw: readonly string[]): GuideStage[] {
  const stages: GuideStage[] = [];
  let block: string[] = [];
  let head: GuideStage | null = null;
  const flush = () => {
    if (!head) return;
    const info = block.map((l) => l.trim()).filter((l) => l && !/^\d{1,2}\.\t/.test(l));
    head.instruction = { en: info[0] ?? "", ar: info.find((l) => ARABIC.test(l)) };
    head.items = readItems(block);
    stages.push(head);
  };
  for (const r of raw) {
    const s = STAGE.exec(r.trim());
    if (s) {
      flush();
      head = { n: Number(s[1]), title: r.trim(), instruction: { en: "" }, items: [] };
      block = [];
    } else block.push(r);
  }
  flush();
  return stages;
}

/** "Decodability report — “Rush, Rush, Rush!” (PH-L02-U1-LS4-T1)" … "Full text:" + lines. */
function readStory(lines: readonly string[]): GuideLesson["story"] {
  const head = lines.findIndex((l) => /^(Decodability|Text) report [—–-] /.test(l));
  const at = lines.findIndex((l, i) => i > head && l === "Full text:");
  if (head < 0 || at < 0) return undefined;
  const m = /^(?:Decodability|Text) report [—–-] [“"](.+)[”"]\s*\(([A-Z0-9-]+)\)/.exec(
    lines[head] ?? "",
  );
  const paragraphs: string[] = [];
  for (const l of lines.slice(at + 1)) {
    if (!l) {
      if (paragraphs.length) break;
      continue;
    }
    if (/^(Fluency check|Audio for this lesson|WCPM)\b/.test(l)) break;
    paragraphs.push(l);
  }
  return m && paragraphs.length ? { id: m[2] ?? "", title: m[1] ?? "", paragraphs } : undefined;
}

function readGame(lines: readonly string[]): GuideLesson["game"] {
  const [heading, ...rest] = lines.filter(Boolean);
  if (!heading) return undefined;
  const keep = rest.filter((l) => !/^(App mechanic|letter: |Printable version)/.test(l));
  return { title: heading, lines: keep };
}
