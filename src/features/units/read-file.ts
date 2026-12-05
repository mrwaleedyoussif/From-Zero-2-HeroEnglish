import "server-only";
import { readBooklet } from "@/features/step/booklet";
import { readMock } from "@/features/step/mock";
import { mockToDoc } from "@/features/step/mock-doc";
import { bookletToUnits } from "@/features/step/to-units";
import { docxText } from "@/lib/docx/text";
import { PHONICS_GUIDE, readGuide } from "@/features/phonics/guide";
import { guideToUnits } from "@/features/phonics/to-units";
import { GRADE_LEVEL, MAP_STRAND, type MapPack } from "@/features/map/pack";
import { packToMocks, packToUnits } from "@/features/map/to-units";
import { isPathwayUnit } from "@/features/pathway/source";
import { guideTestTexts } from "@/features/pathway/test-texts";
import { pathwayToUnits } from "@/features/pathway/to-units";

/** Booklet part files of the STEP Foundation pack (the MASTER files repeat them). */
export const STEP_BOOKLET = /^STEP_F_B[1-4]_[A-Za-z]+_Unit\d_(A1|A2|B1|B2|B2plus)_Part[12]\.docx$/;
/** The pack's full mock exams. */
export const STEP_MOCK = /^STEP_F_Mock_\d{2}\.docx$/;

/** MAP Test practice: one file per subject and grade ("MAP_Reading_G3.json"). */
export const MAP_PACK = /^MAP_(Reading|Language)_G[3-9]\.json$/i;

/**
 * The unit documents in one Drive file: a JSON file holds one unit; a STEP booklet part
 * (.docx) holds several lessons, each becoming a unit. Returns a reason when it can't be read.
 */
export function unitDocsIn(
  path: string,
  bytes: Uint8Array,
  /** The Teacher's Guide beside a Pathway unit file: it holds the texts of the unit test. */
  guide?: Uint8Array | null,
):
  | { docs: unknown[]; mock?: unknown; mocks?: unknown[]; warnings?: string[]; replaces?: boolean }
  | { problem: string } {
  const name = path.split("/").pop() ?? path;
  if (name.toLowerCase().endsWith(".docx")) {
    let text: string;
    try {
      text = docxText(bytes);
    } catch {
      return { problem: "is not a Word document that can be read" };
    }
    if (STEP_MOCK.test(name)) {
      const mock = readMock(name, text);
      return mock?.sections.length
        ? { docs: [], mock: mockToDoc(mock) }
        : { problem: "has no mock exam in it" };
    }
    if (PHONICS_GUIDE.test(name)) {
      const guide = readGuide(name, text);
      return guide?.lessons.length
        ? { docs: guideToUnits(guide) }
        : { problem: "has no Phonics lessons in it" };
    }
    const book = readBooklet(name, text);
    if (!book || book.lessons.length === 0) return { problem: "has no STEP lessons in it" };
    return { docs: bookletToUnits(book) };
  }
  if (MAP_PACK.test(name)) {
    try {
      const pack = JSON.parse(new TextDecoder().decode(bytes).replace(/^\uFEFF/, "")) as MapPack;
      if (!MAP_STRAND[pack.subject] || !GRADE_LEVEL[pack.grade])
        return { problem: "needs a subject (reading or language) and a grade from 3 to 9" };
      return { docs: packToUnits(pack), mocks: packToMocks(pack) };
    } catch {
      return { problem: "is not a MAP practice file that can be read" };
    }
  }
  let doc: unknown;
  try {
    doc = JSON.parse(new TextDecoder().decode(bytes).replace(/^﻿/, ""));
  } catch {
    return { problem: "is not valid JSON" };
  }
  // A Pathway unit: five lessons and a unit test, each becoming a unit document.
  if (!isPathwayUnit(doc)) return { docs: [doc] };
  let texts = {};
  try {
    if (guide) texts = guideTestTexts(docxText(guide).split("\n"));
  } catch {
    // An unreadable guide only costs the test its reading parts, which are reported below.
  }
  const { docs, problems } = pathwayToUnits(doc, texts);
  return { docs, warnings: problems, replaces: true };
}
