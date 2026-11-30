import { getTranslations } from "next-intl/server";
import type { Answered } from "../queries";
import type { Unit } from "../schema";
import { PassageDock } from "./passage-dock";
import { type Audio, UnitQuestions, UnitText } from "./unit-sections";

/** Where a unit's questions about its texts sit (any of them may be missing). */
const ANSWERS =
  "[data-part='questions'],[data-part='controlled'],[data-part='practice'],[data-part='quiz']";

/**
 * A reading text and its questions. On wide screens they stand side by side and the text
 * stays in place while the questions scroll; on narrow ones a "Show the text" button brings
 * the text back over the questions once it has scrolled away.
 */
export async function UnitReading({
  unit,
  audio,
  answers,
}: {
  unit: Unit;
  audio: Audio;
  answers: Record<string, Answered>;
}) {
  const t = await getTranslations("Units");
  const passage = unit.passage;
  const questions = (
    <UnitQuestions
      unitId={unit.id}
      title={t("questions")}
      part="questions"
      set="comprehension"
      questions={unit.comprehension}
      answers={answers}
    />
  );
  if (!passage) return questions;
  const text = <UnitText text={passage} part="passage" audio={audio} />;
  const side = unit.comprehension.length > 0;
  return (
    <>
      {side ? (
        <div className="grid items-start gap-5 lg:grid-cols-2" data-reading>
          <div className="unit-sticky-text">{text}</div>
          {questions}
        </div>
      ) : (
        text
      )}
      <PassageDock
        className={side ? "lg:hidden" : ""}
        area={ANSWERS}
        texts={[
          { anchor: "[data-part='passage']", title: passage.title, paragraphs: passage.paragraphs },
        ]}
      />
    </>
  );
}
