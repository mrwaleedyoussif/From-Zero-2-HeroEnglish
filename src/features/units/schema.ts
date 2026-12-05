import { z } from "zod";

const targets = z
  .object({
    words: z.array(z.string()).default([]),
    structures: z
      .array(z.object({ label: z.string(), patterns: z.array(z.string()).default([]) }))
      .default([]),
  })
  .optional();

/**
 * A course unit as its author wrote it (one JSON file per unit): objectives, words, a reading
 * text, questions with hints, a writing lesson and a writing task. Parsing is strict about what
 * the app shows or checks, and keeps everything else untouched.
 */
const text = z.string().trim().min(1);
const bi = z.object({ en: text, ar: text });

export const LEVELS = ["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];
/** Files write the plus levels as "A1P"; the app shows "A1+". */
const level = z
  .string()
  .transform((v) => v.trim().toUpperCase().replace(/P$/, "+"))
  .pipe(z.enum(LEVELS));

const base = {
  id: text,
  skill: text,
  stem: text,
  difficulty: z.number().int().min(1).max(5).optional(),
  /** Why the answer is right; the Arabic hint is optional (some keys give English only). */
  explanation: z.object({ en: text, ar: z.string().optional() }).optional(),
  /** The part of a quiz the question belongs to ("Part B — Error Identification …"). */
  part: z.string().optional(),
  /** What the voice says for the question (a word to hear, a dictation), not shown as text. */
  say: z.string().optional(),
};
const question = z.discriminatedUnion("type", [
  z.object({
    ...base,
    type: z.literal("mcq"),
    options: z.record(z.string().regex(/^[a-e]$/), text),
    answer: z.string().regex(/^[a-e]$/),
    hints: z.array(bi).max(5).default([]),
  }),
  // Several right answers ("Choose TWO"): the answer lists their letters, e.g. "c, d".
  z.object({
    ...base,
    type: z.literal("multi"),
    options: z.record(z.string().regex(/^[a-e]$/), text),
    answer: z.string().regex(/^[a-e](, ?[a-e])+$/),
  }),
  z.object({ ...base, type: z.literal("tfng"), answer: z.enum(["True", "False", "Not Given"]) }),
  z.object({ ...base, type: z.literal("short"), answer: text }),
  // Typed answers the app can mark: a missing word, a word to form, a sentence to rewrite.
  z.object({
    ...base,
    type: z.enum(["cloze", "note", "word_formation", "error_correction", "transformation"]),
    answer: text,
  }),
  z.object({
    ...base,
    type: z.literal("sequence"),
    events: z.array(text).min(2).max(8),
    /** The right order as letters of the listed events, e.g. "c, d, a, b". */
    answer: text,
  }),
]);
export type Question = z.infer<typeof question>;

export const unitSchema = z
  .object({
    id: z.string().regex(/^[A-Z0-9-]{3,40}$/),
    strand: z.string().regex(/^[A-Z]{1,8}$/),
    level,
    unit: z.number().int().min(1).max(99),
    title: text,
    title_ar: text.optional(),
    topic: text.optional(),
    objectives: z.array(bi).default([]),
    grammar_notes: z.array(bi).default([]),
    vocabulary: z
      .array(
        z.looseObject({
          id: text,
          word: text,
          pos: z.string().optional(),
          ipa: z.string().optional(),
          /** Syllables ("re·fute") and their stress ("oO": the big O is the strong one). */
          syllables: z.string().optional(),
          stress: z.string().optional(),
          definition: z.string().optional(),
          arabic: z.string().optional(),
          example: z.string().optional(),
        }),
      )
      .default([]),
    hook: z.object({ question: bi, prediction: bi }).optional(),
    // Reading and Writing: a text and questions about it.
    passage: z.looseObject({ id: text, title: text, paragraphs: z.array(text).min(1) }).optional(),
    comprehension: z.array(question).default([]),
    // Listening and Speaking: a script to hear, questions, and a speaking task.
    script: z
      .looseObject({
        id: text,
        title: text,
        setting: z.string().optional(),
        lines: z.array(z.object({ speaker: text, text })).min(1),
      })
      .optional(),
    listening: z.array(question).default([]),
    speaking_task: z
      .looseObject({
        prompt: bi,
        points: z.array(text).default([]),
        frames: z.array(text).default([]),
        prep_time_s: z.number().int().optional(),
        speak_time_s: z.number().int().optional(),
        targets,
      })
      .optional(),
    // Shadowing: a model text in short chunks to hear and repeat.
    model_text: z
      .looseObject({
        id: text,
        title: text,
        chunks: z
          .array(
            z.looseObject({
              id: text,
              text,
              display: z.string().optional(),
              intonation: z.string().optional(),
              linking: z.string().optional(),
              word_stress: z.array(z.object({ word: text, pattern: text })).optional(),
            }),
          )
          .min(1),
      })
      .optional(),
    shadow_targets: targets,
    // Language Usage: a text in context, a grammar lesson and practice.
    context_text: z
      .looseObject({ id: text, title: text, paragraphs: z.array(text).min(1) })
      .optional(),
    grammar_lesson: z
      .looseObject({
        name: bi,
        noticing: bi.optional(),
        rule: bi,
        examples: z.array(text).default([]),
        controlled: z.array(question).default([]),
        freer: bi.optional(),
      })
      .optional(),
    practice: z.array(question).default([]),
    /** Where a STEP Foundation lesson comes from (booklet, unit, lesson "1.2" or "UR"). */
    step: z.object({ booklet: z.string(), unit: z.number(), lesson: z.string() }).optional(),
    /** MAP Growth practice: the subject, grade and RIT unit (band "161–170"). */
    map: z
      .object({ subject: z.enum(["reading", "language"]), grade: z.number(), rit: z.number() })
      .optional(),
    /** Where a Phonics lesson comes from: guide level 1–12, unit, lesson (6 = the unit test). */
    phonics: z.object({ level: z.number(), unit: z.number(), lesson: z.number() }).optional(),
    /**
     * A lesson of a unit (Pathway courses): the book level, the unit and its name, and which
     * lesson this is (6 = the unit test). The list shows lessons under their unit.
     */
    part_of: z
      .object({
        level: z.number().int().optional(),
        unit: z.number().int(),
        title: z.string().optional(),
        lesson: z.number().int(),
      })
      .optional(),
    // STEP Foundation lessons: the teaching, then a quiz in groups (a text or a recording each).
    notes: z
      .array(
        z.object({
          heading: z.string(),
          lines: z.array(z.string()).default([]),
          staff: z.boolean().optional(),
        }),
      )
      .default([]),
    quiz: z
      .array(
        z.object({
          id: text,
          title: z.string().optional(),
          text: z.object({ id: text, title: text, paragraphs: z.array(text).min(1) }).optional(),
          /** A recording: "<track>.mp3" in Drive; the script is shown once the quiz is done. */
          track: z.string().optional(),
          script: z.array(z.object({ speaker: text, text })).optional(),
          questions: z.array(question).min(1),
        }),
      )
      .default([]),
    writing_skill: z
      .looseObject({
        name: bi,
        lesson: z.array(text).default([]),
        lesson_ar: z.string().optional(),
        examples: z
          .array(z.object({ wrong: text, right: text, note: z.string().optional() }))
          .default([]),
        model: z.string().optional(),
        practice: z
          .array(z.object({ id: text, instruction: bi, stem: text, answer: text }))
          .default([]),
      })
      .optional(),
    writing_task: z
      .looseObject({
        prompt: bi,
        word_count: z.tuple([z.number().int(), z.number().int()]).optional(),
        planning_frame: z.array(text).default([]),
        starters: z.array(text).default([]),
        checklist: z.array(z.object({ en: text, ar: z.string().optional() })).default([]),
        model_answer_4: z.string().optional(),
      })
      .optional(),
  })
  .loose()
  .superRefine((unit, ctx) => {
    if (
      !unit.passage &&
      !unit.script &&
      !unit.model_text &&
      !unit.context_text &&
      unit.quiz.length === 0
    )
      ctx.addIssue({
        code: "custom",
        message: "no text: passage, script, model_text or context_text",
      });
    const ids = new Set<string>();
    for (const q of questionsOf(unit)) {
      if (ids.has(q.id)) ctx.addIssue({ code: "custom", message: `duplicate question ${q.id}` });
      ids.add(q.id);
      if (q.type === "mcq" && !(q.answer in q.options))
        ctx.addIssue({ code: "custom", message: `${q.id}: answer is not one of the options` });
      if (q.type === "multi" && lettersOf(q.answer).some((l) => !(l in q.options)))
        ctx.addIssue({ code: "custom", message: `${q.id}: an answer is not one of the options` });
    }
  });
export type Unit = z.infer<typeof unitSchema>;

/** Every question of a unit, wherever it sits (reading, listening, grammar, practice). */
export function questionsOf(unit: {
  comprehension: Question[];
  listening: Question[];
  practice: Question[];
  grammar_lesson?: { controlled: Question[] };
  quiz?: { questions: Question[] }[];
}): Question[] {
  return [
    ...unit.comprehension,
    ...unit.listening,
    ...(unit.grammar_lesson?.controlled ?? []),
    ...unit.practice,
    ...(unit.quiz ?? []).flatMap((g) => g.questions),
  ];
}

/** "c, d" or "d,c" → ["c", "d"]: the chosen letters in order. */
export const lettersOf = (v: string) => [...new Set(v.toLowerCase().match(/[a-e]/g) ?? [])].sort();

/** Letters and digits only, lower case: "There are two." equals "there are two". */
const plain = (v: string) =>
  v
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Whether a learner's choice is right. Short answers are not marked by the app. */
export function isCorrect(q: Question, choice: string): boolean | null {
  const said = choice.trim().toLowerCase();
  if (q.type === "short") return null;
  if (q.type === "sequence") {
    const letters = (v: string) => v.toLowerCase().replace(/[^a-h]/g, "");
    return letters(choice) === letters(q.answer);
  }
  if (q.type === "multi") return lettersOf(choice).join() === lettersOf(q.answer).join();
  if (q.type === "mcq" || q.type === "tfng") return said === q.answer.toLowerCase();
  // Typed answers: capitals, punctuation and spacing are forgiven; "a / b" lists alternatives.
  return q.answer.split(" / ").some((accepted) => plain(accepted) === plain(choice));
}

/** Tries before the answer is shown: every hint first for multiple choice, two tries otherwise. */
export const triesAllowed = (q: Question) =>
  q.type === "mcq" ? q.hints.length + 1 : q.type === "multi" ? 1 : 2;

/** The right answer as it is shown once a question is settled. */
export const shownAnswer = (q: Question) =>
  q.type === "mcq"
    ? `${q.answer.toUpperCase()}. ${q.options[q.answer] ?? ""}`
    : q.type === "multi"
      ? lettersOf(q.answer)
          .map((l) => `${l.toUpperCase()}. ${q.options[l] ?? ""}`)
          .join(" · ")
      : q.answer;

/** A question as the learner's browser gets it: no answer, hints or explanation. */
export function publicQuestion(q: Question) {
  return {
    id: q.id,
    type: q.type,
    skill: q.skill,
    stem: q.stem,
    say: q.say,
    options: q.type === "mcq" || q.type === "multi" ? q.options : undefined,
    /** How many answers to choose (questions with several right answers). */
    pick: q.type === "multi" ? lettersOf(q.answer).length : undefined,
    events: q.type === "sequence" ? q.events : undefined,
  };
}
export type PublicQuestion = ReturnType<typeof publicQuestion>;
