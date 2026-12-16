/**
 * The departments each kind of learner is offered, in the Owner's order. Names live in the
 * "Departments" messages (English and Arabic); `inside` lists what a department contains.
 * `soon` here is only the default: the Owner opens, closes or hides each department per audience
 * (Owner → Departments, table department_states), and `departmentsFor` applies that choice.
 */
export const HUES = [
  "violet",
  "blue",
  "green",
  "amber",
  "rose",
  "teal",
  "pink",
  "orange",
  "indigo",
  "cyan",
  "lime",
  "fuchsia",
  "brown",
  "slate",
] as const;
export type Hue = (typeof HUES)[number];

/** The student's page has two divisions, and a third for a school's own departments. */
export const DIVISIONS = ["exam", "general", "school"] as const;
export type Division = (typeof DIVISIONS)[number];

export interface Department {
  key: string;
  division: Division;
  hue: Hue;
  inside?: readonly string[];
  soon: boolean;
  /** The course units behind the department, once loaded (see features/units). */
  strand?: string;
  /** A department with several courses (STEP: four booklets) and its own page. */
  strands?: readonly string[];
  home?: string;
}

/** Where an open department leads inside the app. */
export const departmentHref = (d: Department) =>
  d.home ?? (d.strand ? `/student/units/${d.strand}` : undefined);

const dept = (
  key: string,
  hue: Hue,
  division: Division,
  inside?: readonly string[],
): Department => ({
  key,
  division,
  hue,
  inside,
  soon: true,
});

const PREP = ["units", "mockExams"] as const;
const SKILLS = [
  dept("phonics", "rose", "general"),
  dept("listeningSpeaking", "blue", "general"),
  dept("shadowing", "violet", "general"),
  dept("readingWriting", "green", "general"),
  dept("languageUsage", "amber", "general", ["grammar", "vocabulary"]),
];
// MAP Growth practice: Reading and Language Usage units by grade and RIT band, and tests.
const MAP: Department = {
  ...dept("mapTest", "indigo", "exam", PREP),
  soon: false,
  strands: ["MR", "ML"],
  home: "/student/map",
};
/** Exam Preparation, in the Owner's order: STEP, IELTS, MAP, GAT, SAT. */
const examsWith = (map: Department): Department[] => [
  // STEP Foundation: four booklets (Grammar, Reading, Listening, Composition) and mock exams.
  {
    ...dept("step", "teal", "exam", PREP),
    soon: false,
    strands: ["SG", "SR", "SL", "SC"],
    home: "/student/step",
  },
  dept("ielts", "pink", "exam", PREP),
  map,
  dept("gat", "fuchsia", "exam", PREP),
  dept("sat", "orange", "exam", PREP),
];

// One handwriting department holding both hands, regular (print) letters and joined (cursive):
// each goes from letters to paragraphs with watching, tracing and writing that are marked
// (see features/handwriting).
const HANDWRITING: Department[] = [
  { ...dept("handwriting", "cyan", "general"), soon: false, home: "/student/handwriting" },
];

/** The course-unit strand behind a department, where general learners have one. */
const STRANDS: Partial<Record<string, string>> = {
  phonics: "PH",
  readingWriting: "RW",
  listeningSpeaking: "LS",
  shadowing: "SH",
  languageUsage: "LU",
};

export const AUDIENCES = ["general", "andalus-international"] as const;
export type Audience = (typeof AUDIENCES)[number];

export const CATALOG: Record<Audience, readonly Department[]> = {
  // General learners' four skill departments are open: their units are loaded (see STRANDS).
  general: [
    ...SKILLS.map((d) => (STRANDS[d.key] ? { ...d, soon: false, strand: STRANDS[d.key] } : d)),
    ...HANDWRITING,
    // MAP practice is graded for schools: listed for general learners, "Soon" until the Owner opens it.
    ...examsWith({ ...MAP, soon: true }),
  ],
  // School students get the same units as general learners, open unless the Owner closes them.
  "andalus-international": [
    ...SKILLS.map((d) => (STRANDS[d.key] ? { ...d, soon: false, strand: STRANDS[d.key] } : d)),
    ...HANDWRITING,
    dept("ghars", "lime", "school", ["wordLine", "performingArts"]),
    dept("mcgrawHill", "brown", "school", ["grades3to12"]),
    // NAFS (نافس), the national assessment: listed for the school; no material is loaded yet.
    dept("nafs", "slate", "school", PREP),
    ...examsWith(MAP),
  ],
};

export const isAudience = (value: string): value is Audience =>
  (AUDIENCES as readonly string[]).includes(value);

/**
 * Which list a school's people see, by the school's English name (as its logo is matched).
 * General learners have their own; a school without a list yet gets none.
 */
export function audienceFor(school: { code: string; name_en: string }): Audience | null {
  if (school.code === "GENERAL") return "general";
  const name = school.name_en.toLowerCase().replace(/[^a-z ]/g, "");
  return name.includes("andalus") && name.includes("international")
    ? "andalus-international"
    : null;
}

export const DEPARTMENT_STATES = ["open", "soon", "hidden"] as const;
export type DepartmentState = (typeof DEPARTMENT_STATES)[number];

/** A department as learners of one audience see it, after the Owner's choice. */
export function applyStates(
  audience: Audience,
  chosen: ReadonlyMap<string, DepartmentState>,
): Department[] {
  return CATALOG[audience].flatMap((d) => {
    const state = chosen.get(d.key);
    if (state === "hidden") return [];
    return [state ? { ...d, soon: state === "soon" } : d];
  });
}
