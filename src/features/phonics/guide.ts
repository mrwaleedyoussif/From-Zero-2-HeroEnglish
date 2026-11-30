import { type GuideItem, type GuideKey, readItems, readKeys, tidyLine } from "./items";
import { readLesson, type GuideLesson } from "./lesson";

/**
 * A Phonics & Word Study Teacher's Guide ("Phonics & Word Study – Level 2 Unit 1 – Teacher's
 * Guide.docx", as text). It holds everything the Student Book has, plus the answer keys: an
 * overview, five lessons and a unit test. Pure functions, no I/O.
 */
export interface PhonicsGuide {
  level: number;
  /** As the guide writes it: "A1b", "B1+", "C2". */
  cefr: string;
  unit: number;
  theme: string;
  question?: { en: string; ar: string };
  /** Sound or pattern cards and tips for Arabic speakers, from the unit overview. */
  cards: string[];
  tips: string[];
  lessons: GuideLesson[];
  test?: GuideTest;
}
export interface GuideTest {
  text?: { title: string; paragraphs: string[] };
  parts: { title: string; items: GuideItem[] }[];
  keys: GuideKey[];
}

export const PHONICS_GUIDE =
  /^Phonics & Word Study [–-] Level (\d{1,2}) Unit (\d) [–-] Teacher.s Guide\.docx$/;

const LESSON = /^LESSON (\d) of \d\b/;
const TEST = /^Unit \d+ Test · Teacher.s Edition/;
const APPENDIX = /^Appendix A\b/;

/** The lines between a heading and the next heading the test says ends it. */
function between(lines: readonly string[], from: RegExp, to: RegExp): string[] {
  const start = lines.findIndex((l) => from.test(l));
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && to.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

export function readGuide(name: string, text: string): PhonicsGuide | null {
  const file = PHONICS_GUIDE.exec(name);
  if (!file) return null;
  const raw = text.split("\n").map(tidyLine);
  const lines = raw.map((l) => l.trim());
  const cefr = /^Level · CEFR: Level \d+ · ([ABC][12](?:[ab]|\+)?)(?=\s|$)/.exec(
    lines.find((l) => l.startsWith("Level · CEFR:")) ?? "",
  )?.[1];
  const theme = lines.map((l) => /^Unit \d+: (.+)$/.exec(l)?.[1]).find(Boolean);
  if (!cefr || !theme) return null;
  const qAt = lines.findIndex((l) => l.startsWith("Essential question:"));
  const guide: PhonicsGuide = {
    level: Number(file[1]),
    cefr,
    unit: Number(file[2]),
    theme,
    question:
      qAt >= 0
        ? {
            en: (lines[qAt] ?? "").replace(/^Essential question:\s*/, ""),
            ar: (lines[qAt + 1] ?? "").replace(/^السؤال الأساسي:\s*/, ""),
          }
        : undefined,
    cards: readCards(between(lines, /^Sound Cards\b|^Pattern Cards\b/, /^Arab-Learner Focus$/)),
    tips: between(lines, /^Arab-Learner Focus$/, /^Fluency Targets\b/).filter(Boolean),
    lessons: [],
  };
  const starts = lines.flatMap((l, i) => (LESSON.test(l) ? [i] : []));
  const testAt = lines.findIndex((l) => TEST.test(l));
  starts.forEach((at, k) => {
    const end = starts[k + 1] ?? (testAt > at ? testAt : lines.length);
    const lesson = readLesson(raw.slice(at, end), Number(LESSON.exec(lines[at] ?? "")?.[1]));
    if (lesson) guide.lessons.push(lesson);
  });
  if (testAt >= 0) {
    const end = lines.findIndex((l, i) => i > testAt && APPENDIX.test(l));
    guide.test = readTest(raw.slice(testAt, end < 0 ? undefined : end));
  }
  return guide;
}

/** "SC-… · Sh sh · /ʃ/ · key word shower · mouth image … · audio …" → the useful parts. */
function readCards(lines: readonly string[]): string[] {
  return lines.filter(Boolean).map((l) =>
    /^SC-/.test(l)
      ? l
          .split(" · ")
          .slice(1)
          .filter((p) => !/^(mouth image|audio|picture)\b/.test(p))
          .join(" · ")
      : l,
  );
}

function readTest(raw: readonly string[]): GuideTest {
  const lines = raw.map((l) => l.trim());
  const test: GuideTest = { parts: [], keys: [] };
  const textAt = lines.findIndex((l) => /^Test text: /.test(l));
  if (textAt >= 0) {
    const title = lines[textAt]?.replace(/^Test text:\s*/, "").replace(/^[“"](.*)[”"]$/, "$1");
    const body = lines[textAt + 1] ?? "";
    const paragraphs = body
      .split(/\s{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (title && paragraphs.length) test.text = { title, paragraphs };
  }
  const keyAt = lines.findIndex((l) => /^Answer key with explanations$/.test(l));
  const parts = lines.flatMap((l, i) => (/^Part [A-F]\. /.test(l) ? [i] : []));
  parts.forEach((at, k) => {
    const end = parts[k + 1] ?? (keyAt > at ? keyAt : lines.length);
    test.parts.push({ title: lines[at] ?? "", items: readItems(raw.slice(at + 1, end)) });
  });
  if (keyAt >= 0) test.keys = readKeys(raw.slice(keyAt + 1));
  return test;
}
