import { GOAL_NAMES, GRADE_LEVEL, MAP_STRAND, SUBJECT_NAMES } from "./pack";
import type { MapItem, MapPack, MapPassage } from "./pack";

const LETTERS = ["a", "b", "c", "d", "e"];
const NUMBERED = new Set([
  "story",
  "informational",
  "argument",
  "persuasive",
  "fable",
  "folk tale",
  "paired",
]);
const HEADING = /^\*\*[^*]+\*\*$/;
const two = (n: number) => String(n).padStart(2, "0");
const goalName = (g: string) => GOAL_NAMES[g]?.en ?? g;
/** Questions on paired texts name their goal in words: they count as Informational Text. */
const goalCode = (g: string) => (g in GOAL_NAMES ? g : "IT");

/**
 * A text as the app shows it: the writer's note first (slanted), a poem verse by verse, and the
 * paragraphs of stories and articles numbered, since the questions point to them by number.
 */
export function passageText(p: MapPassage): { title: string; paragraphs: string[] } {
  const out = p.intro ? [`*${p.intro}*`] : [];
  if (p.poem) {
    const verses: string[][] = [[]];
    for (const line of p.paras)
      if (line.trim()) verses[verses.length - 1]?.push(line);
      else verses.push([]);
    out.push(...verses.filter((v) => v.length).map((v) => v.join("\n")));
  } else {
    let n = 0;
    for (const para of p.paras) {
      const line = para.trim();
      if (!line) continue;
      out.push(NUMBERED.has(p.genre) && !HEADING.test(line) ? `(${++n}) ${line}` : line);
    }
  }
  return { title: p.title.replaceAll("*", ""), paragraphs: out };
}

const options = (o: string[]) => Object.fromEntries(o.map((text, i) => [LETTERS[i] ?? "e", text]));
/** "C, D" → ["c", "d"]. */
const keys = (k: string) => k.toLowerCase().match(/[a-e]/g) ?? [];

/** A unit's questions from one item: a two-part item becomes two questions, A then B. */
function unitQuestions(item: MapItem, id: string) {
  const base = { skill: item.sk };
  if (item.t === "ms")
    return [
      {
        ...base,
        id,
        type: "multi",
        stem: item.s,
        options: options(item.o),
        answer: keys(item.k).join(", "),
      },
    ];
  const first = {
    ...base,
    id,
    type: "mcq",
    stem: item.s,
    options: options(item.o),
    answer: keys(item.k)[0],
  };
  if (item.t !== "tp" || !item.pb) return [first];
  return [
    { ...first, id: `${id}A` },
    {
      ...base,
      id: `${id}B`,
      type: "mcq",
      stem: `Part B: ${item.pb.s}`,
      options: options(item.pb.o),
      answer: keys(item.pb.k)[0],
    },
  ];
}

/** The practice units of one subject and grade, as course units (one per RIT band). */
export function packToUnits(pack: MapPack): object[] {
  const strand = MAP_STRAND[pack.subject];
  const subject = SUBJECT_NAMES[pack.subject];
  return pack.units.map((u) => {
    const id = `MAP-${strand[1]}-G${pack.grade}-R${u.n}`;
    return {
      id,
      strand,
      level: GRADE_LEVEL[pack.grade],
      // Unique in the course: grade, then RIT unit (Grade 3 RIT 2 = 32).
      unit: pack.grade * 10 + u.n,
      title: `Grade ${pack.grade} ${subject.en} · ${u.title} (${u.band})`,
      title_ar: `الصف ${pack.grade} · ${subject.ar} · ${u.title} (${u.band})`,
      topic: `MAP Growth · ${subject.en}`,
      map: { subject: pack.subject, grade: pack.grade, rit: u.n },
      notes: u.skills.length ? [{ heading: "In this unit you practise", lines: u.skills }] : [],
      quiz: u.sets.map((s, i) => {
        const group = `${id}-S${two(i + 1)}`;
        const text = s.passage && passageText(s.passage);
        return {
          id: group,
          title: `Practice ${i + 1} · ${goalName(s.goal)}`,
          ...(text ? { text: { id: `${group}-T`, ...text } } : {}),
          questions: s.items.flatMap((item) => unitQuestions(item, `${group}-Q${item.n}`)),
        };
      }),
    };
  });
}

/**
 * The five full practice tests of one subject and grade, as mock exams: one section with no
 * clock (MAP Growth is not timed), each text with its questions, numbered 1 to the end.
 */
export function packToMocks(pack: MapPack): object[] {
  const strand = MAP_STRAND[pack.subject];
  const subject = SUBJECT_NAMES[pack.subject].en;
  return pack.mocks.map((m, at) => {
    const id = `MAP-${strand[1]}-G${pack.grade}-${m.id}`;
    let n = 0;
    return {
      id,
      number: at + 1,
      set: m.id,
      title: `Grade ${pack.grade} ${subject} · Practice test ${m.id}`,
      sections: [
        {
          n: 1,
          name: subject,
          minutes: 0,
          groups: m.sections.map((s, i) => {
            const text = s.passage && passageText(s.passage);
            return {
              id: `${id}-S${two(i + 1)}`,
              title: text?.title ?? s.label ?? goalName(s.items[0]?.g ?? ""),
              ...(text ? { text } : {}),
              questions: s.items.flatMap((item) => {
                const q = (stem: string, o: string[], k: string) => ({
                  id: `${id}-Q${two(++n)}`,
                  n,
                  stem,
                  options: options(o),
                  answer: keys(k).join(","),
                  goal: goalCode(item.g),
                  band: item.b,
                });
                const first = q(item.s, item.o, item.k);
                return item.t === "tp" && item.pb
                  ? [first, q(`Part B: ${item.pb.s}`, item.pb.o, item.pb.k)]
                  : [first];
              }),
            };
          }),
        },
      ],
    };
  });
}
