/**
 * The departments every learner is offered, in the Owner's order: one list, whether or not the
 * learner is in a school. Names live in the "Departments" messages (English and Arabic);
 * `inside` lists what a department contains. `soon` and `hidden` here are only the defaults: the
 * Owner opens, closes or hides each department for everyone (Owner → Departments, table
 * department_states) or for one person, and `listedDepartments` applies the choice for everyone.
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

/** The student's page has two divisions. */
export const DIVISIONS = ["general", "exam"] as const;
export type Division = (typeof DIVISIONS)[number];

export interface Department {
  key: string;
  division: Division;
  hue: Hue;
  inside?: readonly string[];
  soon: boolean;
  /** Not shown until the Owner chooses otherwise (departments with no lessons yet). */
  hidden?: boolean;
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

/** An open department of course units: the strand its units belong to. */
const units = (key: string, hue: Hue, strand: string, inside?: readonly string[]): Department => ({
  ...dept(key, hue, "general", inside),
  soon: false,
  strand,
});

/** Every learner's departments: General English, then Exam Preparation. */
export const CATALOG: readonly Department[] = [
  units("phonics", "rose", "PH"),
  units("listeningSpeaking", "blue", "LS"),
  units("shadowing", "violet", "SH"),
  units("readingWriting", "green", "RW"),
  units("languageUsage", "amber", "LU", ["grammar", "vocabulary"]),
  // One handwriting department holding both hands, regular (print) letters and joined (cursive):
  // each goes from letters to paragraphs with watching, tracing and writing that are marked
  // (see features/handwriting).
  { ...dept("handwriting", "cyan", "general"), soon: false, home: "/student/handwriting" },
  { ...dept("ghars", "lime", "general", ["wordLine", "performingArts"]), hidden: true },
  { ...dept("mcgrawHill", "brown", "general", ["grades3to12"]), hidden: true },
  // STEP Foundation: four booklets (Grammar, Reading, Listening, Composition) and mock exams.
  {
    ...dept("step", "teal", "exam", PREP),
    soon: false,
    strands: ["SG", "SR", "SL", "SC"],
    home: "/student/step",
  },
  dept("ielts", "pink", "exam", PREP),
  // MAP Growth practice: Reading and Language Usage units by grade and RIT band, and tests.
  {
    ...dept("mapTest", "indigo", "exam", PREP),
    soon: false,
    strands: ["MR", "ML"],
    home: "/student/map",
  },
  dept("gat", "fuchsia", "exam", PREP),
  dept("sat", "orange", "exam", PREP),
  // NAFS (نافس), the national assessment: no material is loaded yet.
  { ...dept("nafs", "slate", "exam", PREP), hidden: true },
];

/** The name the one list has in department_states. */
export const LIST = "general";

export const DEPARTMENT_STATES = ["open", "soon", "hidden"] as const;
export type DepartmentState = (typeof DEPARTMENT_STATES)[number];

/** How a department starts, before the Owner chooses. */
export const defaultState = (d: Department): DepartmentState =>
  d.hidden ? "hidden" : d.soon ? "soon" : "open";

/** The list as learners see it, after the Owner's choices for everyone. */
export function applyStates(chosen: ReadonlyMap<string, DepartmentState>): Department[] {
  return CATALOG.flatMap((d) => {
    const state = chosen.get(d.key) ?? defaultState(d);
    return state === "hidden" ? [] : [{ ...d, hidden: undefined, soon: state === "soon" }];
  });
}
