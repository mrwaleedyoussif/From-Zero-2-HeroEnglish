import type { ReactNode } from "react";
import { BookOpenText, HelpCircle, type LucideIcon, Sigma } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Hue } from "@/features/departments/catalog";
import type { Answered } from "../queries";
import type { SetName } from "../marking";
import { paragraphId } from "../recordings";
import { publicQuestion, type Question, shownAnswer, triesAllowed, type Unit } from "../schema";
import { PlayScript } from "./play-script";
import { ReadAlong } from "./read-along";
import { SpeakButton } from "./speak-button";
import { VoiceSpeed } from "./voice-speed";
import { Bi, UnitPanel } from "./unit-panel";
import { QuestionSet } from "./question-set";
import type { Checked } from "./unit-question";

/** Recorded audio by item id (see loadUnit). */
export type Audio = Record<string, string>;

/** A text to read (and hear): a reading passage or a grammar text in context. */
export async function UnitText({
  text,
  part,
  audio,
}: {
  text: { id: string; title: string; paragraphs: string[] };
  part: string;
  audio: Audio;
}) {
  const t = await getTranslations("Units");
  return (
    <UnitPanel hue="green" icon={BookOpenText} title={text.title} part={part}>
      <VoiceSpeed />
      <PlayScript
        src={audio[text.id]}
        lines={text.paragraphs.map((p, i) => ({
          text: p.replaceAll("**", ""),
          src: audio[paragraphId(text.id, i)],
          track: paragraphId(text.id, i),
        }))}
        labels={{ play: t("playPassage"), stop: t("stop") }}
      />
      <div dir="ltr" className="unit-passage flex flex-col gap-3 text-start text-lg">
        {text.paragraphs.map((p, i) => (
          <div key={p} className="flex items-start gap-2">
            <SpeakButton
              text={p.replaceAll("**", "")}
              label={t("listenPara", { n: i + 1 })}
              src={audio[paragraphId(text.id, i)]}
              track={paragraphId(text.id, i)}
            />
            <p>
              <ReadAlong track={paragraphId(text.id, i)} text={p} />
            </p>
          </div>
        ))}
      </div>
    </UnitPanel>
  );
}

/** One exercise: its questions, submitted together; what was done earlier is shown again. */
export function UnitQuestions({
  unitId,
  set,
  title,
  part,
  questions,
  answers,
  from = 1,
  hue = "rose",
  icon = HelpCircle,
  before,
}: {
  unitId: string;
  set: SetName;
  title: string;
  part: string;
  questions: Question[];
  answers: Record<string, Answered>;
  /** Number of the first question (numbering runs on across a unit's sets). */
  from?: number;
  hue?: Hue;
  icon?: LucideIcon;
  /** Shown just before a question (a reading text, a recording, a part heading), by its id. */
  before?: Record<string, ReactNode>;
}) {
  if (questions.length === 0) return null;
  // A question that starts a new part ("Stage 2 · Guided …") gets the part's heading first.
  const heads: Record<string, ReactNode> = { ...before };
  let last: string | undefined;
  for (const q of questions) {
    if (!before && q.part && q.part !== last)
      heads[q.id] = (
        <h3 key="part" className="unit-chip rounded-xl px-3 py-2 font-bold whitespace-pre-line">
          {q.part}
        </h3>
      );
    last = q.part;
  }
  const initial: Record<string, Checked> = {};
  for (const q of questions) {
    const a = answers[q.id];
    if (!a) continue;
    initial[q.id] =
      a.correct !== false || a.tries >= triesAllowed(q)
        ? {
            choice: a.choice,
            correct: a.correct,
            answer: shownAnswer(q),
            explanation: q.explanation,
          }
        : {
            choice: a.choice,
            correct: false,
            hint: q.type === "mcq" ? q.hints[a.tries - 1] : undefined,
          };
  }
  return (
    <UnitPanel hue={hue} icon={icon} title={title} part={part}>
      <QuestionSet
        unitId={unitId}
        set={set}
        questions={questions.map(publicQuestion)}
        from={from}
        initial={initial}
        before={heads}
      />
    </UnitPanel>
  );
}

/** Language Usage: notice, the rule, examples; the controlled questions follow as their own set. */
export async function UnitGrammar({ lesson }: { lesson: NonNullable<Unit["grammar_lesson"]> }) {
  const t = await getTranslations("Units");
  return (
    <UnitPanel hue="teal" icon={Sigma} title={lesson.name.en} part="grammar">
      {lesson.noticing && <Bi en={lesson.noticing.en} ar={lesson.noticing.ar} />}
      <div className="unit-chip rounded-xl p-3">
        <strong>{t("rule")}</strong>
        <Bi en={lesson.rule.en} ar={lesson.rule.ar} />
      </div>
      <ul dir="ltr" className="flex flex-col gap-2 text-start">
        {lesson.examples.map((e) => (
          <li key={e} className="flex items-center gap-2">
            <SpeakButton text={e} label={t("listen")} />
            {e}
          </li>
        ))}
      </ul>
    </UnitPanel>
  );
}
