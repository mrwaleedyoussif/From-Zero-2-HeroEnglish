import { head, pad } from "./place";
import { toQuestion } from "./questions";
import type { PathwayUnit } from "./source";
import type { TestText } from "./test-texts";

/** The unit test as a unit document: one group of questions per part, with its text. */
export function testUnit(
  unit: PathwayUnit,
  id: string,
  texts: Record<string, TestText>,
  problems: string[],
) {
  const sections = new Map<string, PathwayUnit["unit_test"]>();
  for (const item of unit.unit_test) {
    const key = item.section?.trim() || "Unit test";
    sections.set(key, [...(sections.get(key) ?? []), item]);
  }
  let count = 0;
  const quiz = [...sections].flatMap(([section, items], gi) => {
    const letter = /^Part ([A-H])\b/.exec(section)?.[1] ?? "";
    const text = texts[letter];
    if (items.some((i) => i.text_id) && !text) {
      problems.push(`${id}: the text of "${section}" was not found in the Teacher's Guide`);
      return [];
    }
    const questions = items
      .map((item) => toQuestion(`${id}-Q${pad(++count)}`, item, "mcq", section))
      .filter((q) => q !== null);
    if (questions.length === 0) return [];
    return [
      {
        id: `${id}-G${gi + 1}`,
        title: section,
        ...(text ? { text: { id: `${id}-T${letter}`, ...text } } : {}),
        questions,
      },
    ];
  });
  return {
    id,
    ...head(unit, 6),
    title: `Unit ${unit.unit} Test: ${unit.theme}`,
    quiz,
  };
}
