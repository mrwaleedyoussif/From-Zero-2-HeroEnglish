import { describe, expect, it } from "vitest";
import { questionsOf, unitSchema } from "@/features/units/schema";
import { readGuide } from "./guide";
import { spokenStem } from "./spoken";
import { guideToUnits } from "./to-units";

const NAME = "Phonics & Word Study – Level 2 Unit 1 – Teacher's Guide.docx";
// A Teacher's Guide as the Word reader gives it: one paragraph per line, tabs between options.
const GUIDE = [
  "Level · CEFR: Level 2 · A1b · Arabic-speaking learners from Grade 3 upward · American English",
  "Unit 1: My Day",
  "Essential question: What do I do every day?",
  "السؤال الأساسي: ماذا أفعل كل يوم؟",
  "Sound Cards (teacher reference)",
  "SC-PH-L02-U1-01 · Sh sh · /ʃ/ · key word shower · mouth image IMG40 · audio AUD01-N",
  "Arab-Learner Focus",
  "/ʃ/ = ش and /tʃ/ = تش.",
  "Fluency Targets and Rubric",
  "  LESSON 1 of 5     PH-L02-U1-LS1",
  "  Two Letters, One Sound",
  "  B. Objectives and Success Criteria",
  "☆ I can say the sounds of sh and ch.",
  "أستطيع أن أنطق أصوات sh وch.",
  "  C. Vocabulary",
  "   shower   /ˈʃaʊər/   ·   noun",
  "Meaning: water that falls on you to wash your body",
  "المعنى بالعربية: دُش",
  "Example: I take a shower in the morning.",
  "  D. Explanation",
  "A digraph is two letters that make one sound.",
  "Examples (2)",
  "sh says /ʃ/: shower, ship, fish.",
  "ship / chip (/ʃ/ or /tʃ/)",
  "Common Arab-learner mistakes",
  "✗ sip for ship   →   ✓ ship /ʃɪp/",
  "Lips forward for sh.",
  "  Arabic explanation box (read aloud or display)",
  "الحرفان المركّبان حرفان يصدران صوتًا واحدًا.",
  "  G. Practice (4 items in 4 stages)",
  "Stage 1 · Controlled — Find the letter",
  "Choose the letter that makes the sound.",
  "اختر الحرف الذي يصدر الصوت.",
  "1.\tWhich letters say /ʃ/ as in shower?",
  "\ta)  ch\tb)  th",
  "\tc)  sh\td)  wh",
  "Answer distribution: a = 0, b = 0, c = 1, d = 0.",
  "Stage 2 · Guided — Write the first letter",
  "Look at the picture. Say the word. Write the first letter.",
  "1.\t__ower (picture: shower)",
  "Answer: sh",
  "Stage 3 · Freer — Real or made-up?",
  "Write True or False.",
  "1.\tshap is a real English word.",
  "\tTrue\tFalse",
  "Stage 4 · Production — Say it, show it",
  "Say each sound with its action.",
  "1.\tSay /ʃ/ and /tʃ/ with their actions.",
  "Answer: /ʃ/ – shower, /tʃ/ – lunch",
  "  H. Game: Mouth Shape Match",
  "Aim: Link each sound to its mouth shape.",
  "  I. Exit Quiz (1 items)",
  "1.\tListen: ship, chip. Which word starts with /tʃ/?",
  "\ta)  ship\tb)  chip\tc)  sip\td)  hip",
  "  J. Answer Key (English and Arabic)",
  "Stage 1 · Controlled — Find the letter",
  "1. c) sh — sh says /ʃ/.",
  "الحرف sh صوته /ʃ/.",
  "Stage 2 · Guided — Write the first letter",
  "1. sh — shower starts with sh.",
  "Stage 3 · Freer — Real or made-up?",
  "1. False — shap is made up.",
  "Stage 4 · Production — Say it, show it",
  "1. /ʃ/ – shower — Clear sounds.",
  "Exit quiz",
  "1. b) chip — chip starts with /tʃ/.",
  "  L. Teacher Notes",
  "  Decodability report — “Rush!” (PH-L02-U1-LS4-T1)",
  "Full text:",
  "Beth gets up. Rush, rush, rush!",
  "She has a quick bath.",
  "  Fluency check (WCPM)",
  "  Unit 1 Test · Teacher's Edition",
  "  Test text: “Chad and the Fish”",
  "Chad has a pet fish.  The fish swims in a glass dish.",
  "Part A. Listen and identify sounds",
  "1.\tListen to word 1: shop. What is the first sound?",
  "\ta)  /ʃ/\tb)  /tʃ/\tc)  /s/\td)  /θ/",
  "Part C. Spell from dictation",
  "2.\tUnit 1 dictation, item 1: write the word you hear.",
  "Answer: shop",
  "Part D. Read the text and answer",
  "3.\tWhat pet does Chad have?",
  "\ta)  a cat\tb)  a chick\tc)  a dog\td)  a fish",
  "Answer key with explanations",
  "1. a) /ʃ/ — shop starts with /ʃ/.",
  "2. shop — sh-o-p",
  "3. d) a fish — Chad has a pet fish.",
  "  Appendix A · Audio Library (ElevenLabs)",
].join("\n");

describe("Phonics Teacher's Guides", () => {
  const guide = readGuide(NAME, GUIDE);

  it("reads the unit, its lesson and its test with their keys", () => {
    expect(guide).toMatchObject({ level: 2, cefr: "A1b", unit: 1, theme: "My Day" });
    const lesson = guide?.lessons[0];
    expect(lesson).toMatchObject({ id: "PH-L02-U1-LS1", title: "Two Letters, One Sound" });
    expect(lesson?.words[0]).toMatchObject({ word: "shower", ipa: "/ˈʃaʊər/", arabic: "دُش" });
    expect(lesson?.stages.map((s) => s.items[0]?.key?.answer)).toEqual([
      "c",
      "sh",
      "False",
      "/ʃ/ – shower",
    ]);
    expect(lesson?.story).toEqual({
      id: "PH-L02-U1-LS4-T1",
      title: "Rush!",
      paragraphs: ["Beth gets up. Rush, rush, rush!", "She has a quick bath."],
    });
    expect(guide?.test?.text?.paragraphs).toHaveLength(2);
  });

  it("makes app units that pass the unit format, with every item marked or shown", () => {
    const units = guideToUnits(guide!).map((u) => unitSchema.parse(u));
    expect(units.map((u) => [u.id, u.level, u.unit])).toEqual([
      ["PH-L02-U1-LS1", "A1+", 1],
      ["PH-L02-U1-TEST", "A1+", 6],
    ]);
    const qs = questionsOf(units[0]!);
    expect(qs.map((q) => [q.type, "answer" in q ? q.answer : null])).toEqual([
      ["mcq", "c"],
      ["cloze", "sh"],
      ["mcq", "b"],
      ["mcq", "b"],
    ]);
    expect(qs[1]).toMatchObject({ stem: "__ower", say: "shower" });
    expect(units[0]?.notes.map((n) => n.heading)).toContain(
      "Stage 4 · Production — Say it, show it",
    );
    const test = questionsOf(units[1]!);
    expect(test.map((q) => q.say)).toEqual(["shop", "shop", undefined]);
    expect(units[1]?.quiz[2]?.text?.title).toBe("Chad and the Fish");
  });

  it("keeps a plus level apart from the level below it", () => {
    const plus = GUIDE.replace("Level 2 · A1b ·", "Level 7 · B1+ ·");
    const name = NAME.replace("Level 2", "Level 7");
    expect(readGuide(name, plus)?.cefr).toBe("B1+");
    const units = guideToUnits(readGuide(name, plus)!).map((u) => unitSchema.parse(u));
    expect(units[0]?.level).toBe("B1+");
  });

  it("reads only the guides, by their file names", () => {
    expect(
      readGuide("Phonics & Word Study – Level 2 Unit 1 – Student Book.docx", GUIDE),
    ).toBeNull();
  });
});

describe("spokenStem", () => {
  it("takes the word to hear out of the question", () => {
    expect(spokenStem("Listen to item 2: prosperity. Which syllable is stressed?")).toEqual({
      stem: "Listen to item 2. Which syllable is stressed?",
      say: "prosperity",
    });
    expect(spokenStem("Listen: lunch. How many sounds do you hear?  [audio AUD03-N]")).toEqual({
      stem: "Listen. How many sounds do you hear?",
      say: "lunch",
    });
    expect(spokenStem("Which word names a big boat?")).toEqual({
      stem: "Which word names a big boat?",
    });
  });
});
