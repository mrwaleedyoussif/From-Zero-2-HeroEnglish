import { z } from "zod";

const text = z.string().trim().min(1);
const question = z.object({
  id: text,
  n: z.number().int().min(1).max(200),
  stem: text,
  options: z.record(z.string().regex(/^[a-e]$/), text),
  /** One letter, or several for "Choose TWO" ("c,d", in order). */
  answer: z.string().regex(/^[a-e](,[a-e])*$/),
  /** The area a question tests (MAP Growth goals: LT, IT, VO, WR, GU, ME). */
  goal: z.string().optional(),
  /** How hard a question is, as a MAP Growth RIT band ("171–180"): the adaptive test uses it. */
  band: z.string().optional(),
  explanation: z.object({ en: z.string(), ar: z.string().optional() }).optional(),
});
const group = z.object({
  id: text,
  title: z.string().optional(),
  text: z.object({ title: text, paragraphs: z.array(text).min(1) }).optional(),
  /** A recording ("<track>.mp3" in Drive), played once. */
  track: z.string().optional(),
  script: z.array(z.object({ speaker: text, text })).optional(),
  questions: z.array(question).min(1),
});

/** STEP mocks are "M01"…; MAP Growth practice tests "MAP-R-G3-A" (subject, grade, test). */
export const MOCK_ID = /^(M\d{2}|MAP-[RL]-G\d-[A-E])$/;
export const isMapMock = (id: string) => id.startsWith("MAP-");

/**
 * A mock exam as the importer saves it: sections of questions with keys. A section with
 * `minutes: 0` has no clock (MAP Growth is not timed).
 */
export const mockSchema = z.object({
  id: z.string().regex(MOCK_ID),
  number: z.number().int(),
  set: z.string().regex(/^[A-Z]$/),
  title: text,
  band: z.string().optional(),
  sections: z
    .array(
      z.object({
        n: z.number().int().min(1).max(9),
        name: text,
        minutes: z.number().int().min(0).max(240),
        groups: z.array(group).min(1),
      }),
    )
    .min(1),
  guide: z.array(z.object({ min: z.number(), max: z.number(), text })).default([]),
});
export type Mock = z.infer<typeof mockSchema>;
export type MockQuestion = z.infer<typeof question>;

export const questionsIn = (section: Mock["sections"][number]) =>
  section.groups.flatMap((g) => g.questions);

/** How many letters a question asks for. */
export const picks = (answer: string) => answer.split(",").length;

/** Right answers by goal area, for exams whose questions name one. */
export function goalScores(mock: Mock, answers: Record<string, string>) {
  const goals = new Map<string, { right: number; total: number }>();
  for (const q of mock.sections.flatMap(questionsIn)) {
    if (!q.goal) continue;
    const g = goals.get(q.goal) ?? { right: 0, total: 0 };
    g.total++;
    if (answers[q.id] === q.answer) g.right++;
    goals.set(q.goal, g);
  }
  return [...goals].map(([goal, g]) => ({ goal, ...g }));
}

/** Scores by section and in total: one mark per right answer. */
export function scoreMock(mock: Mock, answers: Record<string, string>) {
  const sections = mock.sections.map((s) => {
    const qs = questionsIn(s);
    return { n: s.n, right: qs.filter((q) => answers[q.id] === q.answer).length, total: qs.length };
  });
  return {
    sections,
    score: sections.reduce((a, s) => a + s.right, 0),
    total: sections.reduce((a, s) => a + s.total, 0),
  };
}

/** A section as a learner gets it during the exam: no answers, explanations or scripts. */
export function publicSection(section: Mock["sections"][number]) {
  return {
    n: section.n,
    name: section.name,
    minutes: section.minutes,
    groups: section.groups.map((g) => ({
      id: g.id,
      title: g.title,
      text: g.text,
      track: g.track,
      questions: g.questions.map((q) => ({
        id: q.id,
        n: q.n,
        stem: q.stem,
        options: q.options,
        pick: picks(q.answer),
      })),
    })),
  };
}
export type PublicSection = ReturnType<typeof publicSection>;
