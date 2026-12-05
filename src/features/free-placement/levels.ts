/** The scale of the free placement test: ten levels, six skills, and how hard a question is. */
export const LEVELS = ["A1", "A1P", "A2", "A2P", "B1", "B1P", "B2", "B2P", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];
export const SKILLS = ["GR", "VO", "RD", "LS", "WR", "SP"] as const;
export type Skill = (typeof SKILLS)[number];

/** The taker chooses how long the test is. */
export const MIN_LENGTH = 60;
export const MAX_LENGTH = 150;
export const LENGTH_STEP = 10;
/** One minute for each question: 60 questions have an hour, 150 have two and a half. */
export const SECONDS_EACH = 60;
export const timeAllowed = (length: number) => length * SECONDS_EACH;

/** "A1P" is written "A1+" for people. */
export const levelLabel = (level: string) => level.replace("P", "+");
export const levelName = (index: number) => levelLabel(LEVELS[clampLevel(index)] ?? "A1");
export const clampLevel = (index: number) => Math.min(LEVELS.length - 1, Math.max(0, index));

/** Ability is measured in logits; neighbouring levels sit this far apart. */
export const STEP = 0.8;
/** With four options a guess is right one time in four. */
export const GUESS = 0.25;
/** The ability of a learner right at a level: A1 = −3.6 … C2 = +3.6. */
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

/** Ability on a 0–100 scale: about 9 at A1, 50 between B1 and B1+, about 91 at C2. */
export function scoreOf(theta: number): number {
  const low = centre(0) - STEP;
  const high = centre(LEVELS.length - 1) + STEP;
  return Math.round(100 * Math.min(1, Math.max(0, (theta - low) / (high - low))));
}
