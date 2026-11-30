/**
 * What the voice says for a Phonics question, taken out of the stem so the learner hears it
 * instead of reading it ("Listen to word 1: shop. What is the first sound?" → stem "Listen to
 * word 1. What is the first sound?", say "shop"). Pure.
 */
export function spokenStem(raw: string, answer?: string): { stem: string; say?: string } {
  const stem = raw.replace(/\s*\[audio [^\]]+\]\s*/g, " ").trim();
  const numbered = /^(Listen to (?:word|item|pair|sentence|phrase) \d+): (.+?)\. (.+)$/.exec(stem);
  if (numbered) return { stem: `${numbered[1]}. ${numbered[3]}`, say: numbered[2] };
  const plain = /^Listen: (.+?)\. (.+)$/.exec(stem);
  if (plain) return { stem: `Listen. ${plain[2]}`, say: plain[1] };
  const picture = /\s*\(picture: ([^)]+)\)/.exec(stem);
  if (picture) return { stem: stem.replace(picture[0], "").trim(), say: picture[1] };
  const dictation = /\bdictation, item (\d+): (write the (?:word|sentence) you hear\.?)$/.exec(
    stem,
  );
  if (dictation && answer)
    return { stem: `Dictation ${dictation[1]}: ${dictation[2]}`, say: answer };
  return { stem };
}

/** The app level for a guide's CEFR band: the two halves of A1 and A2 are A1/A1+ and A2/A2+. */
const LEVEL_OF: Record<string, string> = {
  A1a: "A1",
  A1b: "A1+",
  A2a: "A2",
  A2b: "A2+",
  B1a: "B1",
  B1b: "B1",
  "B1+": "B1+",
  B2a: "B2",
  B2b: "B2",
  "B2+": "B2+",
  C1: "C1",
  C2: "C2",
};
export const appLevel = (cefr: string) => LEVEL_OF[cefr] ?? cefr.replace(/[ab]$/, "");
/** The second guide level sharing an app level (B1b, B2b) is numbered after the first. */
export const levelOffset = (cefr: string) => (/^B[12]b$/.test(cefr) ? 36 : 0);
