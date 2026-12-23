/**
 * The scale of the free placement test: eleven levels (PA1 = Pre-A1), the skills, and how hard a
 * question is. The multiple-choice test asks grammar, vocabulary, reading and listening; writing
 * and speaking are open tasks done after the result.
 */
export const LEVELS = [
  "PA1",
  "A1",
  "A1P",
  "A2",
  "A2P",
  "B1",
  "B1P",
  "B2",
  "B2P",
  "C1",
  "C2",
] as const;
export type Level = (typeof LEVELS)[number];
export const SKILLS = ["GR", "VO", "RD", "LS", "WR", "SP"] as const;
export type Skill = (typeof SKILLS)[number];
export const MCQ_SKILLS = ["GR", "VO", "RD", "LS"] as const satisfies readonly Skill[];
/**
 * Who the questions are written for, and the General English groups: young learners (KG2
 * to grade 6, up to 12), teens (grades 7–12, 13–17) and adults (18 and over, after school).
 */
export const AGES = ["Y", "T", "A"] as const;
export type Age = (typeof AGES)[number];

/** Ages a taker may give, in years. */
export const MIN_AGE = 5;
export const MAX_AGE = 99;
/** The group for an age: young learners up to 12, teens 13–17, adults 18 and over. */
export const ageGroup = (years: number): Age => (years <= 12 ? "Y" : years < 18 ? "T" : "A");

/** The highest level each group is taught: B1, B2+ and C2. */
export const GROUP_TOP: Record<Age, Level> = { Y: "B1", T: "B2P", A: "C2" };
/** The test asks young learners up to A2+ first; B1 comes only to those who do well (below). */
const TEST_TOP: Record<Age, Level> = { ...GROUP_TOP, Y: "A2P" };
/**
 * A young learner who gets more than `above` of the questions right is given B1 questions in the
 * last `most` places of the test: `first` of them, then more while at least `keep` are right.
 */
export const CHILD_STRETCH = { level: "B1", above: 0.75, first: 5, most: 10, keep: 0.6 } as const;
/** The highest level (index) a taker of this age is asked and placed at; no age = no limit. */
export const topLevelFor = (years: number | null | undefined): number =>
  years == null ? LEVELS.length - 1 : LEVELS.indexOf(TEST_TOP[ageGroup(years)]);

/** The taker chooses how long the test is. */
export const MIN_LENGTH = 60;
export const MAX_LENGTH = 150;
export const LENGTH_STEP = 10;
/** One minute for each question: 60 questions have an hour, 150 have two and a half. */
export const SECONDS_EACH = 60;
export const timeAllowed = (length: number) => length * SECONDS_EACH;

/** "A1P" is written "A1+" and "PA1" "Pre-A1" for people. */
export const levelLabel = (level: string) => (level === "PA1" ? "Pre-A1" : level.replace("P", "+"));
/** The course level a result suggests starting at: Pre-A1 starts at A1, the first course level. */
export const startLabel = (level: string) => (level === "PA1" ? "A1" : levelLabel(level));
export const levelName = (index: number) => levelLabel(LEVELS[clampLevel(index)] ?? "A1");
export const clampLevel = (index: number) => Math.min(LEVELS.length - 1, Math.max(0, index));

/** Ability is measured in logits; neighbouring levels sit this far apart. */
export const STEP = 0.8;
/** With four options a guess is right one time in four. */
export const GUESS = 0.25;
/** The ability of a learner right at a level: Pre-A1 = −4.0 … C2 = +4.0. */
export const centre = (level: number) => (level - (LEVELS.length - 1) / 2) * STEP;
export const nearestLevel = (theta: number) =>
  clampLevel(Math.round(theta / STEP + (LEVELS.length - 1) / 2));

/**
 * How hard a question is. The bank says what share of learners at the question's own level
 * should get it right (`estP`, guessing included); the difficulty is the ability at which a
 * learner would know the answer half the time.
 */
export function difficulty(level: number, estP: number): number {
  const knows = Math.min(0.97, Math.max(0.03, (estP - GUESS) / (1 - GUESS)));
  return centre(level) - Math.log(knows / (1 - knows));
}

/** The chance that a learner of ability `theta` answers a question of difficulty `b` right. */
export const chance = (theta: number, b: number) =>
  GUESS + (1 - GUESS) / (1 + Math.exp(-(theta - b)));

/** Ability on a 0–100 scale: about 8 at Pre-A1, 50 at B1, about 92 at C2. */
export function scoreOf(theta: number): number {
  const low = centre(0) - STEP;
  const high = centre(LEVELS.length - 1) + STEP;
  return Math.round(100 * Math.min(1, Math.max(0, (theta - low) / (high - low))));
}
