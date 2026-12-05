/**
 * The texts of a unit test. The unit file names them only ("test-B"); the words are in the
 * Teacher's Guide, in its "Photocopiable Unit Test": under each "Part B – Read the story" comes
 * the instruction, then "📖 Title", then the text up to the first numbered question.
 */
export interface TestText {
  title: string;
  paragraphs: string[];
}

const PART = /^Part ([A-H]) [–-] /;
const ARABIC = /[؀-ۿ]/;

export function guideTestTexts(lines: readonly string[]): Record<string, TestText> {
  const start = lines.findIndex((l) => /^Photocopiable Unit Test/i.test(l.trim()));
  const out: Record<string, TestText> = {};
  if (start < 0) return out;
  let letter = "";
  for (let i = start + 1; i < lines.length; i++) {
    const line = (lines[i] ?? "").trim();
    const part = PART.exec(line);
    if (part) {
      // The answer key repeats the part headings: the test itself is read once.
      if (part[1] === "A" && letter) break;
      letter = part[1] ?? "";
      continue;
    }
    if (!letter || !/^📖/u.test(line) || out[letter]) continue;
    const paragraphs: string[] = [];
    for (let j = i + 1; j < lines.length; j++) {
      const p = (lines[j] ?? "").trim();
      if (/^\d{1,2}\.\s/.test(p) || PART.test(p)) break;
      if (p && !ARABIC.test(p)) paragraphs.push(p);
    }
    const title = line.replace(/^📖\s*/u, "").trim();
    if (title && paragraphs.length) out[letter] = { title, paragraphs };
  }
  return out;
}
