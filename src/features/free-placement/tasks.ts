import { z } from "zod";
import bundled from "../../../content/placement/tasks.json";
import { AGES, type Age, LEVELS } from "./levels";

/** A writing or speaking task of the Owner's bank (content/placement/tasks.json). */
export const taskSchema = z.object({
  id: z.string().regex(/^PB-(WR|SP)-[A-Z0-9]+-[YTA]-\d{4}$/),
  kind: z.enum(["writing", "speaking"]),
  level: z.enum(LEVELS),
  age: z.enum(AGES),
  title: z.string(),
  type: z.string(),
  prompt: z.string(),
  prompt_ar: z.string(),
  include: z.array(z.string()),
  asks: z.array(z.string()),
  follow: z.array(z.string()),
  length: z.string(),
  time: z.string(),
  sample: z.string(),
  pictures: z.number().int().min(0),
});
export type Task = z.infer<typeof taskSchema>;
export type TaskKind = Task["kind"];

const criterion = z.object({ name: z.string(), levels: z.record(z.string(), z.string()) });
const band = z.object({ from: z.number(), to: z.number(), means: z.string() });
const rubric = z.object({ criteria: z.array(criterion), bands: z.array(band) });
export type Rubric = z.infer<typeof rubric>;

const fileSchema = z.object({
  rubrics: z.object({ writing: rubric, speaking: rubric }),
  tasks: z.array(taskSchema),
});

let parsed: z.infer<typeof fileSchema> | undefined;
const bank = () => (parsed ??= fileSchema.parse(bundled));

export const rubricFor = (kind: TaskKind): Rubric => bank().rubrics[kind];
export const taskById = (id: string): Task | undefined => bank().tasks.find((t) => t.id === id);
export const allTasks = (): readonly Task[] => bank().tasks;

/** Groups to try for a learner: their own, then older ones, then younger ones. */
const agesFrom = (age: Age): Age[] => {
  const at = AGES.indexOf(age);
  return [...AGES.slice(at), ...AGES.slice(0, at).reverse()];
};

/** A small, stable number from a text: the same sitting always gets the same task. */
const hash = (text: string) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/**
 * The task of this kind for a sitting: at the learner's level (else the nearest level, lower
 * first), from their age group (else the nearest group), chosen by the sitting's id.
 */
export function pickTask(
  tasks: readonly Task[],
  kind: TaskKind,
  level: number,
  age: Age,
  key: string,
): Task | null {
  const order = LEVELS.map((code, i) => ({
    code,
    d: Math.abs(i - level) * 2 + (i > level ? 1 : 0),
  }))
    .sort((a, b) => a.d - b.d)
    .map((l) => l.code);
  for (const code of order)
    for (const group of agesFrom(age)) {
      const fit = tasks.filter((t) => t.kind === kind && t.level === code && t.age === group);
      if (fit.length) return fit[hash(`${key}:${kind}`) % fit.length] ?? null;
    }
  return null;
}

/** The pictures of a task, as served from public/placement/tasks. */
export const taskPictures = (task: Task): string[] =>
  Array.from({ length: task.pictures }, (_, i) => `/placement/tasks/${task.id}-${i + 1}.png`);

/** Speaking tries per sitting: each one is marked by the AI reader. */
export const SPEAKING_TRIES = 3;

export { countWords } from "./words";
