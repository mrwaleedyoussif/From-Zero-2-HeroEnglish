import { estimate } from "./estimate.ts";
import { LEVELS, nearestLevel, scoreOf, SKILLS, type Skill } from "./levels.ts";
import { type AskedItem, marksOf } from "./sitting.ts";

export interface SkillResult {
  skill: Skill;
  asked: number;
  right: number;
  /** Level index (0 = Pre-A1 … 10 = C2) and the same ability on the 0–100 scale. */
  level: number;
  score: number;
}

export interface Summary {
  /** 11 = the scale with Pre-A1 (from the 4,000-item bank); missing = the old A1–C2 scale. */
  scale?: 11;
  level: number;
  score: number;
  asked: number;
  right: number;
  theta: number;
  skills: SkillResult[];
  /** Skills clearly above and clearly below the taker's overall level. */
  strong: Skill[];
  weak: Skill[];
  /** Ids of questions whose "can do" lines make the feedback: to practise, and already able. */
  practise: string[];
  can: string[];
}

/** A skill counts as stronger or weaker when it is this far (in logits) from the overall. */
const CLEAR = 0.45;

function distinct(items: readonly AskedItem[], max: number): string[] {
  const subs = new Set<string>();
  const out: string[] = [];
  for (const i of items) {
    if (subs.has(i.sub) || out.length >= max) continue;
    subs.add(i.sub);
    out.push(i.id);
  }
  return out;
}

/**
 * The result of a finished test: the overall level and score, the same for each skill that
 * was asked (a skill's estimate leans on the overall one, since it rests on fewer answers),
 * and what to say in the feedback.
 */
export function summarise(
  asked: readonly AskedItem[],
  /** The highest level this taker can be placed at (young children: A2+). */
  highest: number = LEVELS.length - 1,
): Summary {
  const overall = estimate(marksOf(asked));
  const level = Math.min(highest, nearestLevel(overall.theta));
  const skills = SKILLS.flatMap((skill) => {
    const mine = asked.filter((a) => a.skill === skill);
    if (mine.length === 0) return [];
    const est = estimate(marksOf(mine), { mean: overall.theta, sd: 1.2 });
    return [
      {
        skill,
        asked: mine.length,
        right: mine.filter((a) => a.right).length,
        level: Math.min(highest, nearestLevel(est.theta)),
        score: scoreOf(est.theta),
        theta: est.theta,
      },
    ];
  });
  const byAbility = [...skills].sort((a, b) => b.theta - a.theta);
  let strong = byAbility.filter((s) => s.theta - overall.theta >= CLEAR).map((s) => s.skill);
  let weak = byAbility.filter((s) => overall.theta - s.theta >= CLEAR).map((s) => s.skill);
  const [top, bottom] = [byAbility[0], byAbility.at(-1)];
  // Nothing stands out clearly: still name the best and the weakest, if they differ at all.
  if (top && bottom && top.theta - bottom.theta >= 0.2) {
    if (strong.length === 0) strong = [top.skill];
    if (weak.length === 0) weak = [bottom.skill];
  }
  const missed = asked
    .filter((a) => !a.right && a.level <= level)
    .sort(
      (a, b) =>
        a.level - b.level || Number(weak.includes(b.skill)) - Number(weak.includes(a.skill)),
    );
  const done = asked
    .filter((a) => a.right && a.level >= level - 1)
    .sort((a, b) => b.level - a.level);
  return {
    scale: 11,
    level,
    score: scoreOf(overall.theta),
    asked: asked.length,
    right: asked.filter((a) => a.right).length,
    theta: Math.round(overall.theta * 100) / 100,
    skills: skills.map(({ theta: _theta, ...s }) => s),
    strong: strong.slice(0, 2),
    weak: weak.slice(0, 2),
    practise: distinct(missed, 5),
    can: distinct(done, 3),
  };
}
