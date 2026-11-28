/**
 * Reading along: which word of which text the voice is saying now, so the page can light it
 * up. A recording has no word times, so they are worked out from the length of the words and
 * the pauses at commas and full stops; the device voice reports its words where it can.
 */
const isWord = (token: string) => /[\p{L}\p{N}]/u.test(token);
/** The words a voice says, in order (marks standing alone, like "|" or "...", are not words). */
export const wordsOf = (text: string) => text.replaceAll("**", "").split(/\s+/).filter(isWord);

/** The word a character position of the text falls in. */
export function wordAt(text: string, charIndex: number): number {
  return Math.max(0, wordsOf(text.slice(0, Math.max(0, charIndex) + 1)).length - 1);
}

/** How much of the time each word takes: its letters, plus a pause after , ; : and . ? ! */
const weight = (word: string) =>
  word.replace(/[^\p{L}\p{N}]/gu, "").length +
  1 +
  (/[.?!…]["'”’)]*$/.test(word) ? 5 : /[,;:—-]$/.test(word) ? 2 : 0);

/** The word being said when `fraction` (0 to 1) of the recording has played. */
export function wordAtTime(text: string, fraction: number): number {
  const weights = wordsOf(text).map(weight);
  const total = weights.reduce((a, b) => a + b, 0);
  let passed = 0;
  for (let i = 0; i < weights.length; i++) {
    passed += weights[i] ?? 0;
    if (fraction * total < passed) return i;
  }
  return Math.max(0, weights.length - 1);
}

/** About how long the device voice takes to say a text at a given rate, in milliseconds. */
export const spokenMs = (text: string, rate: number) =>
  (text.length * 68 + 250) / Math.max(0.3, rate);

let now: { track: string; index: number } | null = null;
const watchers = new Set<() => void>();
/** The word lit up in a text (by the text's id), or -1 when the voice is elsewhere. */
export const readingIndex = (track: string) => (now?.track === track ? now.index : -1);
export function setReading(track: string | null, index = 0) {
  if (now?.track === (track ?? undefined) && now?.index === index) return;
  now = track ? { track, index } : null;
  watchers.forEach((w) => w());
}
export function watchReading(w: () => void) {
  watchers.add(w);
  return () => void watchers.delete(w);
}
