import { toQuestion } from "./questions";
import type { PathwayActivity, PathwayLesson, PathwayText, PathwayUnit } from "./source";
import { head, pad } from "./place";
import { testUnit } from "./to-test";
import type { TestText } from "./test-texts";

const STAGES: Record<string, string> = {
  controlled: "Controlled practice",
  guided: "Guided practice",
  freer: "Freer practice",
  production: "Production",
};
const lines = (text?: string) =>
  (text ?? "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
type Note = { heading: string; lines: string[]; staff?: boolean };
const note = (heading: string, body: (string | undefined)[], staff = false): Note[] => {
  const kept = body.map((l) => l?.trim() ?? "").filter(Boolean);
  return kept.length ? [{ heading, lines: kept, ...(staff ? { staff } : {}) }] : [];
};
const textOf = (t: PathwayText, id: string) => ({
  id: t.audio_id || t.id || id,
  title: t.title,
  paragraphs: lines(t.body),
});

/** English lines with their Arabic beside them; a line without Arabic is not an aim. */
const pairs = (en: string[] = [], ar: string[] = []) =>
  en.flatMap((line, i) =>
    line?.trim() && ar[i]?.trim() ? [{ en: line.trim(), ar: ar[i].trim() }] : [],
  );

/** The lesson text an activity is about: one its items name, one its instruction names, or the first. */
function textFor(activity: PathwayActivity, texts: PathwayText[]): PathwayText | undefined {
  const named = activity.items?.find((i) => i.text_id)?.text_id;
  return (
    texts.find((t) => named && t.id === named) ??
    texts.find((t) => t.title && activity.instructions?.includes(t.title)) ??
    texts[0]
  );
}

function lessonUnit(unit: PathwayUnit, lesson: PathwayLesson, n: number) {
  const texts = (lesson.texts ?? []).filter((t) => t.title && lines(t.body).length);
  const used = new Set<PathwayText>();
  let last: PathwayText | undefined;
  const quiz = [];
  const notes: Note[] = [];
  let task;
  for (const a of lesson.activities ?? []) {
    const part = [a.stage ? STAGES[a.stage] : "", a.instructions, a.instructions_ar]
      .map((l) => l?.trim() ?? "")
      .filter(Boolean)
      .join("\n");
    if (a.type === "writing" && a.prompt && a.instructions_ar && !task) {
      task = {
        prompt: { en: a.prompt.trim(), ar: a.instructions_ar.trim() },
        ...(a.min_words && a.max_words ? { word_count: [a.min_words, a.max_words] } : {}),
        planning_frame: a.organizer ? [a.organizer] : [],
        checklist: (a.checklist ?? []).filter(Boolean).map((en) => ({ en })),
        ...(a.items?.[0]?.answer ? { model_answer_4: a.items[0].answer } : {}),
      };
      continue;
    }
    const questions = (a.items ?? [])
      .map((item, i) =>
        toQuestion(
          `${a.id}-${pad(i + 1)}`,
          item,
          a.type,
          part,
          a.instructions?.replace(/^[A-Za-z ]+ practice:\s*/, "").trim() || undefined,
        ),
      )
      .filter((q) => q !== null);
    if (questions.length === 0) {
      if (a.type === "organizer") notes.push(...note(`Organizer: ${a.organizer ?? ""}`, [part]));
      continue;
    }
    const text = textFor(a, texts);
    const fresh = text && text !== last;
    if (text) used.add((last = text));
    quiz.push({
      id: a.id,
      title: text?.title,
      ...(fresh ? { text: textOf(text, `${a.id}-T`) } : {}),
      questions,
    });
  }
  const exit = (lesson.exit_quiz ?? [])
    .map((item, i) => toQuestion(`${lesson.id}-X${pad(i + 1)}`, item, "mcq", "Exit quiz"))
    .filter((q) => q !== null);
  if (exit.length) quiz.push({ id: `${lesson.id}-EXIT`, questions: exit });
  const ex = lesson.explanation ?? {};
  return {
    id: lesson.id,
    ...head(unit, n),
    title: lesson.title,
    objectives: pairs(lesson.objectives, lesson.objectives_ar),
    vocabulary: (lesson.vocabulary ?? []).map((w, i) => ({
      id: w.audio_id || `${lesson.id}-W${pad(i + 1)}`,
      word: w.word,
      pos: w.pos,
      ipa: w.ipa,
      definition: w.definition,
      arabic: w.arabic,
      example: w.example,
    })),
    notes: [
      ...(n === 1 ? note("Big question", [unit.essential_question]) : []),
      ...note(
        "I can… · أستطيع…",
        (lesson.success_criteria ?? []).flatMap((c, i) => [c, lesson.success_criteria_ar?.[i]]),
      ),
      ...note("Learn", lines(ex.text)),
      ...note("Examples", ex.examples ?? []),
      ...note("Common mistakes", ex.common_errors ?? []),
      ...note("شرح بالعربية", lines(ex.arabic)),
      // A text no activity asks about is still read.
      ...texts.filter((t) => !used.has(t)).flatMap((t) => note(`Read: ${t.title}`, lines(t.body))),
      ...texts.flatMap((t) =>
        note(
          `Glossary: ${t.title}`,
          (t.glossary ?? []).map((g) =>
            [g.word, g.definition, g.arabic].filter(Boolean).join(" — "),
          ),
        ),
      ),
      ...notes,
      ...note(
        `Game: ${lesson.game?.name ?? ""}`,
        [lesson.game?.mechanic, ...(lesson.game?.rules ?? [])],
        true,
      ),
    ],
    quiz,
    ...(task ? { writing_task: task } : {}),
  };
}

/**
 * A Pathway unit → its five lessons and its unit test as course unit documents (the shape the
 * unit importer checks). `testTexts` are the reading texts of the test, by part letter, from
 * the Teacher's Guide; a part whose text is missing is left out and reported.
 */
export function pathwayToUnits(unit: PathwayUnit, testTexts: Record<string, TestText> = {}) {
  const problems: string[] = [];
  const docs: unknown[] = unit.lessons
    .slice(0, 5)
    .map((lesson, i) => lessonUnit(unit, lesson, i + 1));
  const first = unit.lessons[0]?.id ?? "";
  const testId = first.replace(/-LS\d$/, "-TEST");
  if (unit.unit_test.length && testId !== first) {
    const test = testUnit(unit, testId, testTexts, problems);
    if (test.quiz.length) docs.push(test);
  }
  return { docs, problems };
}
