/**
 * MAP Growth practice as the Owner's earlier app kept it (content/map/<subject>_<grade>.json):
 * for one subject and grade, RIT units of practice sets and five full practice tests. All of it
 * is the Owner's own material, written in the style of the test; none of it is an NWEA item.
 */
export interface MapItem {
  n: number;
  /** mc = one answer; ms = several ("C, D"); tp = two parts (Part B in `pb`). */
  t: "mc" | "ms" | "tp";
  s: string;
  o: string[];
  k: string;
  sk: string;
  /** RIT band, e.g. "161–170". */
  b: string;
  /** Goal area: LT, IT, VO (Reading) or WR, GU, ME (Language Usage). */
  g: string;
  pb?: { s: string; o: string[]; k: string };
}
export interface MapPassage {
  title: string;
  genre: string;
  paras: string[];
  intro?: string;
  poem?: boolean;
}
export interface MapPack {
  grade: number;
  subject: "reading" | "language";
  units: {
    id: string;
    n: number;
    title: string;
    band: string;
    skills: string[];
    sets: { goal: string; set: string; passage: MapPassage | null; items: MapItem[] }[];
  }[];
  mocks: {
    id: string;
    note: string;
    sections: { label?: string; passage: MapPassage | null; items: MapItem[] }[];
  }[];
}

export const MAP_GRADES = [3, 4, 5, 6, 7, 8, 9] as const;
export const MAP_SUBJECTS = ["reading", "language"] as const;
export type MapSubject = (typeof MAP_SUBJECTS)[number];
export const MAP_KEYS = MAP_SUBJECTS.flatMap((s) => MAP_GRADES.map((g) => `${s}_${g}`));

/** The course a subject's practice units belong to. */
export const MAP_STRAND = { reading: "MR", language: "ML" } as const;
/** The goal areas of each subject, in the test's order. */
export const MAP_GOALS = { reading: ["LT", "IT", "VO"], language: ["WR", "GU", "ME"] } as const;

export const GOAL_NAMES: Record<string, { en: string; ar: string }> = {
  LT: { en: "Literary Text", ar: "النص الأدبي" },
  IT: { en: "Informational Text", ar: "النص المعلوماتي" },
  VO: { en: "Vocabulary", ar: "المفردات" },
  WR: { en: "Writing", ar: "الكتابة" },
  GU: { en: "Grammar and Usage", ar: "القواعد والاستخدام" },
  ME: { en: "Mechanics", ar: "الترقيم والإملاء والحروف الكبيرة" },
};
export const SUBJECT_NAMES = {
  reading: { en: "Reading", ar: "القراءة" },
  language: { en: "Language Usage", ar: "استخدام اللغة" },
} as const;

/** Units are filed by level in the app: each grade takes the next one (Grade 3 = A1 … 9 = B2). */
export const GRADE_LEVEL: Record<number, string> = {
  3: "A1",
  4: "A1+",
  5: "A2",
  6: "A2+",
  7: "B1",
  8: "B1+",
  9: "B2",
};
