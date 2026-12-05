import type { PathwayItem } from "./source";

const LETTERS = ["a", "b", "c", "d", "e"] as const;
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Where the right option sits: the file gives its letter ("c") or its words ("am"). */
function rightIndex(options: string[], answer: string): number {
  const a = answer.trim();
  if (/^[a-h]$/i.test(a) && a.toLowerCase().charCodeAt(0) - 97 < options.length)
    return a.toLowerCase().charCodeAt(0) - 97;
  const exact = options.findIndex((o) => o.trim() === a);
  return exact >= 0 ? exact : options.findIndex((o) => plain(o) === plain(a));
}

/** At most five options are shown: the right one keeps its place among those kept. */
function shown(options: string[], right: number): { options: string[]; right: number } {
  if (options.length <= LETTERS.length) return { options, right };
  const others = options
    .map((_, i) => i)
    .filter((i) => i !== right)
    .slice(0, LETTERS.length - 1);
  const kept = [...others, right].sort((x, y) => x - y);
  return { options: kept.map((i) => options[i] ?? ""), right: kept.indexOf(right) };
}

/** The order of the given pieces that makes the answer sentence, as letters ("b, c, a"). */
function orderOf(options: string[], answer: string): string | null {
  const a = answer.trim();
  if (/^[a-h](\s*,\s*[a-h])+$/i.test(a))
    return a
      .toLowerCase()
      .split(/\s*,\s*/)
      .join(", ");
  let rest = plain(a);
  const left = options.map((o, i) => ({ i, text: plain(o) })).filter((o) => o.text);
  const order: number[] = [];
  while (left.length > 0) {
    // The longest piece that fits comes first, so "years old" is not taken for "years".
    const fits = left
      .filter((o) => rest.startsWith(o.text))
      .sort((x, y) => y.text.length - x.text.length)[0];
    if (!fits) return null;
    order.push(fits.i);
    rest = rest.slice(fits.text.length);
    left.splice(left.indexOf(fits), 1);
  }
  return rest === "" ? order.map((i) => LETTERS[i]).join(", ") : null;
}

/**
 * One item of an activity, an exit quiz or a unit test as a question the app can show and
 * mark. `kind` is the activity's type; an item the app cannot ask (a timed reading, a broken
 * key) gives null and is left out.
 */
export function toQuestion(
  id: string,
  item: PathwayItem,
  kind: string,
  part?: string,
  /** What to ask when the item has no wording of its own (the activity's instruction). */
  ask = "Choose the correct answer.",
) {
  const stem = item.q?.trim() || ((item.options ?? []).length >= 2 ? ask : "");
  const answer = item.answer?.trim();
  if (!stem || !answer || kind === "timed_reading") return null;
  const base = {
    id,
    skill: item.skill?.trim() || kind,
    stem,
    ...(part ? { part } : {}),
    ...(item.explanation?.trim()
      ? {
          explanation: {
            en: item.explanation.trim(),
            ...(item.explanation_ar?.trim() ? { ar: item.explanation_ar.trim() } : {}),
          },
        }
      : {}),
  };
  const options = (item.options ?? []).map((o) => String(o).trim()).filter(Boolean);
  // True or false has two choices only (the app's own true/false adds "Not given").
  if (kind === "true_false" && /^(true|false)$/i.test(answer))
    return {
      ...base,
      type: "mcq" as const,
      options: { a: "True", b: "False" },
      answer: /^true$/i.test(answer) ? "a" : "b",
      hints: [],
    };
  if (kind === "order" && options.length >= 2 && options.length <= 8) {
    const order = orderOf(options, answer);
    if (order) return { ...base, type: "sequence" as const, events: options, answer: order };
    return { ...base, type: "transformation" as const, answer };
  }
  if (options.length >= 2) {
    const at = rightIndex(options, answer);
    if (at < 0) return null;
    const cut = shown(options, at);
    return {
      ...base,
      type: "mcq" as const,
      options: Object.fromEntries(cut.options.map((o, i) => [LETTERS[i], o])),
      answer: LETTERS[cut.right] ?? "a",
      hints: [],
    };
  }
  // A missing word is marked; a sentence of the learner's own is shown beside a model answer.
  return { ...base, type: kind === "gap_fill" ? ("cloze" as const) : ("short" as const), answer };
}
