import { Ear, Mic, Repeat2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Answered } from "../queries";
import { frameId, frameText, lineId } from "../recordings";
import type { Unit } from "../schema";
import { PlayScript } from "./play-script";
import { ReadAlong } from "./read-along";
import { SpeakButton } from "./speak-button";
import { SpeechCheck } from "./speech-check";
import { Bi, UnitPanel } from "./unit-panel";
import { VoiceSpeed } from "./voice-speed";
import type { Audio } from "./unit-sections";

/** Listening: hear the script first; the written script stays folded until asked for. */
export async function UnitScript({
  script,
  unitId,
  audio,
}: {
  script: NonNullable<Unit["script"]>;
  unitId: string;
  audio: Audio;
}) {
  const t = await getTranslations("Units");
  // Line recordings are numbered in order: <unit>-LIN01, -LIN02, …
  const lines = script.lines.map((l, i) => ({
    ...l,
    src: audio[lineId(unitId, i)],
    track: lineId(unitId, i),
  }));
  return (
    <UnitPanel hue="blue" icon={Ear} title={script.title} part="script">
      {script.setting && <p className="text-muted-foreground">{script.setting}</p>}
      <VoiceSpeed />
      <PlayScript
        src={audio[script.id]}
        lines={lines}
        labels={{ play: t("playAll"), stop: t("stop") }}
      />
      <details>
        <summary className="cursor-pointer font-semibold">{t("showScript")}</summary>
        <ol dir="ltr" className="mt-3 flex flex-col gap-2 text-start">
          {lines.map((line, i) => (
            <li key={`${i}-${line.text}`} className="flex items-start gap-2">
              <SpeakButton text={line.text} label={t("listen")} src={line.src} track={line.track} />
              <p>
                <strong>{line.speaker}:</strong> <ReadAlong track={line.track} text={line.text} />
              </p>
            </li>
          ))}
        </ol>
      </details>
    </UnitPanel>
  );
}

/** Speaking: the task, what to cover, useful phrases and the time to prepare and speak. */
export async function UnitSpeaking({
  task,
  unitId,
  audio,
  answers,
}: {
  task: NonNullable<Unit["speaking_task"]>;
  unitId: string;
  audio: Audio;
  answers: Record<string, Answered>;
}) {
  const t = await getTranslations("Units");
  return (
    <UnitPanel hue="orange" icon={Mic} title={t("speakingTask")} part="speaking">
      <Bi en={task.prompt.en} ar={task.prompt.ar} />
      {(task.prep_time_s || task.speak_time_s) && (
        <p className="unit-chip self-start rounded-full px-3 py-1 text-sm font-semibold">
          {t("speakingTime", { prep: task.prep_time_s ?? 0, speak: task.speak_time_s ?? 0 })}
        </p>
      )}
      {task.points.length > 0 && (
        <ul className="flex list-disc flex-col gap-1 ps-5">
          {task.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {task.frames.length > 0 && <VoiceSpeed />}
      <ul dir="ltr" className="flex flex-col gap-2">
        {task.frames.map((f, i) => (
          <li key={f} className="flex items-center gap-2">
            <SpeakButton
              text={frameText(f)}
              label={t("listen")}
              src={audio[frameId(unitId, i)]}
              track={frameId(unitId, i)}
            />
            <span className="unit-chip rounded-full px-3 py-1 text-sm">
              <ReadAlong track={frameId(unitId, i)} text={f} />
            </span>
          </li>
        ))}
      </ul>
      {task.targets && (
        <SpeechCheck
          unitId={unitId}
          target="speaking"
          long
          best={answers["speech:speaking"]?.score}
        />
      )}
    </UnitPanel>
  );
}

/** Shadowing: hear each short piece, then say it with the same stress (CAPITALS) and tune. */
export async function UnitShadow({
  model,
  unitId,
  audio,
  answers,
}: {
  model: NonNullable<Unit["model_text"]>;
  unitId: string;
  audio: Audio;
  answers: Record<string, Answered>;
}) {
  const t = await getTranslations("Units");
  return (
    <UnitPanel hue="violet" icon={Repeat2} title={model.title} part="shadow">
      <p className="text-muted-foreground">{t("shadowHelp")}</p>
      <VoiceSpeed />
      <PlayScript
        slow
        src={audio[`${unitId}-SPD01`]}
        lines={model.chunks.map((c) => ({ text: c.text, src: audio[c.id], track: c.id }))}
        labels={{ play: t("playAll"), stop: t("stop") }}
      />
      <ol dir="ltr" className="flex flex-col gap-3 text-start">
        {model.chunks.map((c) => (
          <li
            key={c.id}
            data-chunk={c.id}
            className="flex items-start gap-3 rounded-xl border border-border bg-background p-3"
          >
            <SpeakButton text={c.text} label={t("listen")} src={audio[c.id]} track={c.id} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="text-lg font-medium">
                <ReadAlong track={c.id} text={c.display ?? c.text} />{" "}
                {c.intonation && (
                  <span className="unit-chip rounded-full px-2">{c.intonation}</span>
                )}
              </p>
              {c.linking && <p className="text-sm text-muted-foreground">{c.linking}</p>}
              <SpeechCheck unitId={unitId} target={c.id} best={answers[`speech:${c.id}`]?.score} />
            </div>
          </li>
        ))}
      </ol>
    </UnitPanel>
  );
}
