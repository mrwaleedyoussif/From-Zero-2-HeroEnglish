import type { GuideItem, GuideKey } from "./items";
import type { GuideLesson } from "./lesson";
import type { PhonicsGuide } from "./guide";
import { appLevel, levelOffset, spokenStem } from "./spoken";

export const PHONICS_STRAND = "PH";
const pad = (n: number) => String(n).padStart(2, "0");
/** A worked or open answer ("e.g., wheel", a whole sentence of one's own) is not marked. */
const isOpen = (answer: string) =>
  /^(e\.g\.|any\b)/i.test(answer) || answer.split(/\s+/).length > 3;

/**
 * One item as a unit question: multiple choice when it has options (the key gives the letter,
 * or "True"/"False"), a written answer the app marks, or an open answer it shows as a model.
 * An item without an answer is left out rather than marked wrongly.
 */
function question(id: string, item: GuideItem & { key?: GuideKey }, part: string, open = false) {
  const key = item.key;
  const written = item.answer ?? (item.options ? undefined : key?.answer);
  const { stem, say } = spokenStem(item.stem, written);
  if (!stem) return null;
  const base = {
    id,
    skill: "phonics",
    stem,
    part,
    ...(say ? { say } : {}),
    ...(key?.en ? { explanation: { en: key.en, ...(key.ar ? { ar: key.ar } : {}) } } : {}),
  };
  if (item.options && Object.keys(item.options).length >= 2) {
    const options = item.options;
    const answer = /^[a-d]$/.test(key?.answer ?? "")
      ? key?.answer
      : Object.entries(options).find(([, text]) => text === key?.answer)?.[0];
    return answer && answer in options
      ? { ...base, type: "mcq" as const, options, answer, hints: [] }
      : null;
  }
  if (!written) return null;
  const dictation = /\bdictation\b/i.test(stem);
  return {
    ...base,
    type: !dictation && (open || isOpen(written)) ? ("short" as const) : ("cloze" as const),
    answer: written,
  };
}

const partOf = (title: string, instruction: { en: string; ar?: string }) =>
  [title, instruction.en, instruction.ar].filter(Boolean).join("\n");

function lessonUnit(guide: PhonicsGuide, lesson: GuideLesson) {
  const [one, ...rest] = lesson.stages;
  const four = rest.find((s) => s.n === 4);
  const qs = (stage: GuideLesson["stages"][number]) =>
    stage.items
      .map((item) =>
        question(
          `${lesson.id}-S${stage.n}-${pad(item.n)}`,
          item,
          partOf(stage.title, stage.instruction),
          stage.n >= 3 && !item.options && isOpen(item.answer ?? ""),
        ),
      )
      .filter((q) => q !== null);
  const notes = [
    ...(lesson.n === 1 && guide.question
      ? [{ heading: "Big question · السؤال الكبير", lines: [guide.question.en, guide.question.ar] }]
      : []),
    ...(lesson.n === 1 && guide.cards.length
      ? [{ heading: "Sound cards · بطاقات الأصوات", lines: guide.cards }]
      : []),
    ...(lesson.n === 1 && guide.tips.length
      ? [{ heading: "Tips for Arabic speakers · نصائح للناطقين بالعربية", lines: guide.tips }]
      : []),
    ...(lesson.mistakes.length ? [{ heading: "Watch out! · انتبه!", lines: lesson.mistakes }] : []),
    ...(four
      ? [
          {
            heading: four.title,
            lines: [
              four.instruction.en,
              ...(four.instruction.ar ? [four.instruction.ar] : []),
              ...four.items.map((i) => `▸ ${i.stem}`),
            ],
          },
        ]
      : []),
    ...(lesson.game ? [{ heading: lesson.game.title, lines: lesson.game.lines, staff: true }] : []),
  ];
  return {
    ...head(guide, lesson.n),
    id: lesson.id,
    title: `U${guide.unit} · ${lesson.n}. ${lesson.title}`,
    phonics: { level: guide.level, unit: guide.unit, lesson: lesson.n },
    objectives: lesson.objectives,
    vocabulary: lesson.words.map((w, i) => ({ id: `${lesson.id}-W${pad(i + 1)}`, ...w })),
    passage: lesson.story,
    grammar_lesson: {
      name: { en: "Learn it", ar: "تعلّم" },
      rule: { en: lesson.explanation.en, ar: lesson.explanation.ar ?? lesson.explanation.en },
      examples: lesson.examples,
      controlled: one ? qs(one) : [],
    },
    practice: rest.filter((s) => s.n < 4).flatMap(qs),
    notes,
    quiz: [
      {
        id: `${lesson.id}-X`,
        title: "Exit ticket",
        questions: lesson.exit
          .map((item) =>
            question(`${lesson.id}-X${pad(item.n)}`, item, "Exit ticket · بطاقة الخروج"),
          )
          .filter((q) => q !== null),
      },
    ],
  };
}

function head(guide: PhonicsGuide, lesson: number) {
  return {
    strand: PHONICS_STRAND,
    level: appLevel(guide.cefr),
    unit: levelOffset(guide.cefr) + (guide.unit - 1) * 6 + lesson,
    topic: `Level ${guide.level} (${guide.cefr}) · Unit ${guide.unit}: ${guide.theme}`,
  };
}

function testUnit(guide: PhonicsGuide) {
  const test = guide.test;
  if (!test?.parts.length) return null;
  const id = `PH-L${pad(guide.level)}-U${guide.unit}-TEST`;
  return {
    ...head(guide, 6),
    id,
    title: `U${guide.unit} · Unit ${guide.unit} Test: ${guide.theme}`,
    phonics: { level: guide.level, unit: guide.unit, lesson: 6 },
    quiz: test.parts.map((p, pi) => ({
      id: `${id}-G${pi + 1}`,
      title: p.title,
      text: /^Part D\b/.test(p.title) && test.text ? { id: `${id}-T1`, ...test.text } : undefined,
      questions: p.items
        .map((item) =>
          question(`${id}-Q${pad(item.n)}`, { ...item, key: test.keys[item.n - 1] }, p.title),
        )
        .filter((q) => q !== null),
    })),
  };
}

/** A Teacher's Guide → its five lessons and its unit test, as course unit documents. */
export function guideToUnits(guide: PhonicsGuide) {
  const units: object[] = guide.lessons.map((l) => lessonUnit(guide, l));
  const test = testUnit(guide);
  if (test) units.push(test);
  return units;
}
