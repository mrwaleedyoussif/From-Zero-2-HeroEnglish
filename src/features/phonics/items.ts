/**
 * Questions and answer keys of the Phonics & Word Study Teacher's Guides (as text: one
 * paragraph per line, table cells and option columns separated by tabs). Pure functions.
 */

export interface GuideItem {
  n: number;
  stem: string;
  /** Multiple choice ("a)  ship<tab>b)  chip …", or a True / False pair). */
  options?: Record<string, string>;
  /** A written answer, as the guide gives it under the item ("Answer: sh"). */
  answer?: string;
}
export interface GuideKey {
  /** The letter of a multiple-choice answer, or the written answer. */
  answer: string;
  en: string;
  ar?: string;
}

const ITEM = /^(\d{1,2})\.\t\s*(.*)$/;
const LETTERED = /^([a-d])\)\s+(.+)$/;
const ANSWER = /^Answer:\s*(.+)$/;
const KEY = /^(\d{1,2})\.\s+(?:([a-d])\)\s+)?(.+?)(?:\s+—\s+(.*))?$/;
const ARABIC = /[؀-ۿ]/;

/** Lines without the "\\." escapes some exports add, odd spaces turned into plain ones. */
export const tidyLine = (line: string) =>
  line
    .replace(/\\([._*[\]()#!-])/g, "$1")
    .replace(/[  ]/g, " ")
    .trimEnd();

/** The option cells of one line: "a)  ch", "b)  th" … or "True", "False". */
function optionsIn(line: string): [string, string][] | null {
  const cells = line
    .split("\t")
    .map((c) => c.trim())
    .filter(Boolean);
  if (cells.length === 2 && cells[0] === "True" && cells[1] === "False")
    return [
      ["a", "True"],
      ["b", "False"],
    ];
  const out: [string, string][] = [];
  for (const cell of cells) {
    const m = LETTERED.exec(cell);
    if (!m) return null;
    out.push([m[1] ?? "a", (m[2] ?? "").trim()]);
  }
  return out.length ? out : null;
}

/**
 * The numbered items in a block of lines. An item is "N.<tab>stem", then its option lines
 * (indented with a tab) or an "Answer:" line. Anything else (instructions, notes) is skipped.
 */
export function readItems(lines: readonly string[]): GuideItem[] {
  const items: GuideItem[] = [];
  let current: GuideItem | null = null;
  for (const raw of lines) {
    const line = tidyLine(raw);
    const item = ITEM.exec(line);
    if (item) {
      current = { n: Number(item[1]), stem: (item[2] ?? "").trim() };
      items.push(current);
      continue;
    }
    if (!current) continue;
    const answer = ANSWER.exec(line.trim());
    if (answer) {
      current.answer = (answer[1] ?? "").trim();
      continue;
    }
    const options = line.startsWith("\t") ? optionsIn(line) : null;
    if (options) {
      current.options ??= {};
      for (const [letter, text] of options) current.options[letter] = text;
    }
  }
  return items;
}

/**
 * An answer key: "N. c) sh — why" (multiple choice) or "N. sh — why" (written), each followed
 * by its Arabic line. Entries are returned in order; numbering starts again for each part.
 */
export function readKeys(lines: readonly string[]): GuideKey[] {
  const out: GuideKey[] = [];
  for (const raw of lines) {
    const line = tidyLine(raw).trim();
    if (!line) continue;
    const last = out.at(-1);
    if (ARABIC.test(line) && !/^\d{1,2}\.\s/.test(line)) {
      if (last && !last.ar) last.ar = line;
      continue;
    }
    const k = KEY.exec(line);
    if (!k) continue;
    out.push({ answer: (k[2] ?? k[3] ?? "").trim(), en: (k[4] ?? k[3] ?? "").trim() });
  }
  return out;
}

/** Keys of a block, cut at its part headings ("Stage 1 · …", "Exit quiz"), by heading. */
export function keysByPart(
  lines: readonly string[],
  heading: (line: string) => string | null,
): Map<string, GuideKey[]> {
  const out = new Map<string, GuideKey[]>();
  let part = "";
  let block: string[] = [];
  const flush = () => {
    if (block.length) out.set(part, [...(out.get(part) ?? []), ...readKeys(block)]);
    block = [];
  };
  for (const raw of lines) {
    const name = heading(tidyLine(raw).trim());
    if (name !== null) {
      flush();
      part = name;
    } else block.push(raw);
  }
  flush();
  return out;
}
