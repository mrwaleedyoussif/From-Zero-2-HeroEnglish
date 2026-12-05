/**
 * A unit of the English Pathway Programme as its author's file gives it ("… – Level 1 Unit 1 –
 * JSON.json"): a theme, five lessons and a unit test. Only what the app reads is described.
 */
export interface PathwayItem {
  q: string;
  answer: string;
  options?: string[];
  explanation?: string;
  explanation_ar?: string;
  skill?: string;
  text_id?: string;
  section?: string;
}

export interface PathwayText {
  id?: string;
  type?: string;
  title: string;
  body: string;
  audio_id?: string;
  glossary?: { word: string; definition: string; arabic?: string }[];
}

export interface PathwayActivity {
  id: string;
  type: string;
  stage?: string;
  instructions?: string;
  instructions_ar?: string;
  items?: PathwayItem[];
  prompt?: string;
  checklist?: string[];
  min_words?: number;
  max_words?: number;
  organizer?: string;
}

export interface PathwayLesson {
  id: string;
  title: string;
  objectives?: string[];
  objectives_ar?: string[];
  success_criteria?: string[];
  success_criteria_ar?: string[];
  vocabulary?: {
    word: string;
    pos?: string;
    ipa?: string;
    definition?: string;
    arabic?: string;
    example?: string;
    audio_id?: string;
  }[];
  explanation?: { text?: string; examples?: string[]; common_errors?: string[]; arabic?: string };
  texts?: PathwayText[];
  activities?: PathwayActivity[];
  game?: { name?: string; mechanic?: string; rules?: string[] };
  exit_quiz?: PathwayItem[];
}

export interface PathwayUnit {
  strand: string;
  level: number;
  cefr: string;
  unit: number;
  theme: string;
  essential_question?: string;
  lessons: PathwayLesson[];
  unit_test: PathwayItem[];
}

/** The course strand each Pathway strand is shown under (Language Usage holds grammar). */
export const PATHWAY_STRANDS: Record<string, string> = {
  reading_writing: "RW",
  grammar_vocabulary: "LU",
};

/** Unit files of the programme: "Reading & Writing – Level 1 Unit 1 – JSON.json". */
export const PATHWAY_JSON = /^(.+) – Level (\d{1,2}) Unit (\d) – JSON\.json$/;
/** The Teacher's Guide beside a unit file: it alone holds the texts of the unit test. */
export const guideNameOf = (json: string) =>
  json.replace(/ – JSON\.json$/, " – Teacher's Guide.docx");
export const sameName = (a: string, b: string) =>
  a.normalize("NFC").replace(/[’‘]/g, "'") === b.normalize("NFC").replace(/[’‘]/g, "'");

export function isPathwayUnit(doc: unknown): doc is PathwayUnit {
  const d = doc as Partial<PathwayUnit> | null;
  return (
    !!d &&
    typeof d === "object" &&
    typeof d.strand === "string" &&
    d.strand in PATHWAY_STRANDS &&
    Array.isArray(d.lessons) &&
    Array.isArray(d.unit_test) &&
    typeof d.cefr === "string" &&
    typeof d.theme === "string"
  );
}
