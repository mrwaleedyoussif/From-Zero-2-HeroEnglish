import { getTranslations } from "next-intl/server";
import { paragraphId } from "../recordings";
import { PlayScript } from "./play-script";
import { ReadAlong } from "./read-along";
import { SpeakButton } from "./speak-button";
import { VoiceSpeed } from "./voice-speed";

/**
 * A reading text the learner can also hear: the whole text or one paragraph at a time, at the
 * speed they choose. A recording is used where there is one, the device voice otherwise.
 */
export async function PassageBody({
  text,
  audio,
}: {
  text: { id: string; paragraphs: string[] };
  /** Recorded audio by item id (see loadUnit). */
  audio: Record<string, string>;
}) {
  const t = await getTranslations("Units");
  return (
    <>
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
          <div key={i} className="flex items-start gap-2">
            <SpeakButton
              text={p.replaceAll("**", "")}
              label={t("listenPara", { n: i + 1 })}
              src={audio[paragraphId(text.id, i)]}
              track={paragraphId(text.id, i)}
            />
            <p className="whitespace-pre-line">
              <ReadAlong track={paragraphId(text.id, i)} text={p} />
            </p>
          </div>
        ))}
      </div>
    </>
  );
}
