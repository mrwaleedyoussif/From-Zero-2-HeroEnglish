/**
 * Which recordings a course unit needs, read from its content. Each one becomes a file named
 * "<id>.mp3" in Drive 02_Media, which the unit's page then plays instead of the device voice.
 */
export const KINDS = ["words", "shadow", "frames", "lines", "texts"] as const;
export type Kind = (typeof KINDS)[number];
export type Gender = "female" | "male";

export interface Recording {
  id: string;
  kind: Kind;
  text: string;
  gender: Gender;
  /** Tells apart two speakers of the same gender in one dialogue. */
  slot: number;
}

interface Profile {
  voice_profile?: { gender?: string };
}
interface Text {
  id?: string;
  paragraphs?: string[];
}
/** The parts of a unit file that are read aloud (everything else is ignored). */
export interface Spoken {
  id: string;
  vocabulary?: { id?: string; word?: string }[];
  model_text?: Profile & { chunks?: { id?: string; text?: string }[] };
  speaking_task?: { frames?: string[] };
  script?: {
    speakers?: (Profile & { label?: string })[];
    lines?: { speaker?: string; text?: string }[];
  };
  passage?: Text;
  context_text?: Text;
  /** A lesson's reading texts inside its quiz (STEP and MAP texts are only read). */
  quiz?: { text?: Text }[];
  step?: unknown;
  map?: unknown;
}

const pad = (n: number) => String(n).padStart(2, "0");
export const lineId = (unitId: string, i: number) => `${unitId}-LIN${pad(i + 1)}`;
export const frameId = (unitId: string, i: number) => `${unitId}-FRM${pad(i + 1)}`;
export const paragraphId = (textId: string, i: number) => `${textId}-P${pad(i + 1)}`;
/** A quiz text's name for its recordings: a unit's files all start with the unit's id. */
export const quizTextId = (unitId: string, textId: string) =>
  textId.startsWith(`${unitId}-`) ? textId : `${unitId}-${textId}`;

const gender = (p?: Profile): Gender =>
  /^m(ale)?$/i.test(p?.voice_profile?.gender ?? "") ? "male" : "female";
/** What is said for a sentence frame: its gaps ("I am from ...") are simply left out. */
export const frameText = (frame: string) =>
  frame
    .replace(/\.{2,}|…|_+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/ ([.?!,])/g, "$1")
    .trim();
const clean = (text: string) => text.replaceAll("**", "").replace(/\s+/g, " ").trim();
/** A word on its own is said as a tiny sentence, so the voice lands on it naturally. */
const wordText = (word: string) => {
  const w = clean(word);
  return /[.?!]$/.test(w) ? w : `${w.charAt(0).toUpperCase()}${w.slice(1)}.`;
};

export function recordingsOf(unit: Spoken): Recording[] {
  const out: Recording[] = [];
  const add = (
    kind: Kind,
    id: string | undefined,
    text: string,
    g: Gender = "female",
    slot = 0,
  ) => {
    if (id && /^[A-Za-z0-9_-]{3,60}$/.test(id) && /[A-Za-z]/.test(text))
      out.push({ id, kind, text, gender: g, slot });
  };
  for (const w of unit.vocabulary ?? []) add("words", w.id, wordText(w.word ?? ""));
  const model = gender(unit.model_text);
  for (const c of unit.model_text?.chunks ?? []) add("shadow", c.id, clean(c.text ?? ""), model);
  (unit.speaking_task?.frames ?? []).forEach((f, i) =>
    add("frames", frameId(unit.id, i), frameText(f)),
  );

  // Each speaker keeps one voice; two speakers of the same gender get different ones.
  const voices = new Map<string, { gender: Gender; slot: number }>();
  const count = { female: 0, male: 0 };
  const voiceOf = (label: string) => {
    let v = voices.get(label);
    if (!v) {
      const g = gender(unit.script?.speakers?.find((s) => s.label === label));
      v = { gender: g, slot: count[g]++ };
      voices.set(label, v);
    }
    return v;
  };
  (unit.script?.lines ?? []).forEach((l, i) => {
    const v = voiceOf(l.speaker ?? "");
    add("lines", lineId(unit.id, i), clean(l.text ?? ""), v.gender, v.slot);
  });
  for (const text of [unit.passage, unit.context_text])
    (text?.paragraphs ?? []).forEach((p, i) => {
      if (text?.id) add("texts", paragraphId(text.id, i), clean(p));
    });
  if (!unit.step && !unit.map)
    for (const g of unit.quiz ?? [])
      (g.text?.paragraphs ?? []).forEach((p, i) => {
        if (g.text?.id) add("texts", paragraphId(quizTextId(unit.id, g.text.id), i), clean(p));
      });
  return out;
}

/** Credits a text costs: one for each character. */
export const cost = (items: { text: string }[]) => items.reduce((n, r) => n + r.text.length, 0);
