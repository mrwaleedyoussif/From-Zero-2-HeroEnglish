"use client";

import { Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { setSpeechLevel, speak } from "@/features/units/voice";
import { levelLabel } from "../levels";
import type { PublicQuestion } from "../schema";

/**
 * A listening text, read aloud by the device's own voices (a different voice for each speaker
 * when the device has several). It can be played a set number of times; the words are never
 * shown. If the device has no voice, the taker can carry on without listening questions.
 */
export function Listen({
  audio,
  onNoSound,
}: {
  audio: NonNullable<PublicQuestion["audio"]>;
  onNoSound: () => void;
}) {
  const t = useTranslations("FreeTest");
  const [left, setLeft] = useState(audio.plays);
  const [playing, setPlaying] = useState(false);
  // No voice on this device (some school tablets): say so instead of a button that does nothing.
  const silent = useSyncExternalStore(
    () => () => {},
    () => !("speechSynthesis" in window),
    () => false,
  );

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const play = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    setSpeechLevel(levelLabel(audio.level));
    setPlaying(true);
    setLeft((n) => n - 1);
    audio.lines.forEach((line, i) =>
      speak(line.text, {
        speaker: line.who,
        onEnd: i === audio.lines.length - 1 ? () => setPlaying(false) : undefined,
      }),
    );
  };

  return (
    <div className="flex flex-col items-start gap-2" data-free-audio={audio.key}>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={play}
          disabled={silent || playing || left <= 0}
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#fcd34d] px-5 font-bold text-[#0e223d] outline-none focus-visible:ring-4 focus-visible:ring-white disabled:opacity-50"
          data-free-play
        >
          <Volume2 aria-hidden className={`size-6 ${playing ? "fp-speaking" : ""}`} />
          {playing ? t("playing") : left < audio.plays ? t("playAgain") : t("play")}
        </button>
        <span className="text-sm text-[var(--z-soft)]" aria-live="polite">
          {left > 0 ? t("playsLeft", { n: left }) : t("noPlays")}
        </span>
      </div>
      <p className="text-xs text-[var(--z-soft)]">{silent ? t("noVoice") : t("deviceVoice")}</p>
      <button
        type="button"
        onClick={onNoSound}
        className="min-h-11 text-sm underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-white"
        data-free-nosound
      >
        {t("noSound")}
      </button>
    </div>
  );
}
