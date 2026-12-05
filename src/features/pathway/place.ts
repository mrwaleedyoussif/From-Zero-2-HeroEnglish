import { appLevel, levelOffset } from "@/features/phonics/spoken";
import { PATHWAY_STRANDS, type PathwayUnit } from "./source";

export const pad = (n: number) => String(n).padStart(2, "0");

/** Where a lesson (1–5) or the unit test (6) of a Pathway unit sits in its course. */
export function head(unit: PathwayUnit, n: number) {
  return {
    strand: PATHWAY_STRANDS[unit.strand] ?? "RW",
    level: appLevel(unit.cefr),
    unit: levelOffset(unit.cefr) + (unit.unit - 1) * 6 + n,
    topic: `Level ${unit.level} (${unit.cefr}) · Unit ${unit.unit}: ${unit.theme}`,
    part_of: { level: unit.level, unit: unit.unit, title: unit.theme, lesson: n },
  };
}
