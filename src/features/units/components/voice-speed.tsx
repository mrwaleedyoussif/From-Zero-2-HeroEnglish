"use client";

import { Gauge, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useSyncExternalStore } from "react";
import {
  MAX_SPEED,
  MIN_SPEED,
  setVoiceSpeed,
  SPEED_STEP,
  voiceSpeed,
  watchVoiceSpeed,
} from "../voice";

const button =
  "inline-flex size-10 items-center justify-center rounded-full border-2 border-border bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40";

/**
 * How fast the voice speaks: slower and faster buttons around the speed in use (100% is the
 * voice's normal speed). The learner's own choice, for recordings and the device voice alike;
 * kept on the device, so it is the same in every part of every unit.
 */
export function VoiceSpeed() {
  const t = useTranslations("Units.speed");
  const speed = useSyncExternalStore(watchVoiceSpeed, voiceSpeed, () => 1);
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("voiceSpeed"));
      if (saved) setVoiceSpeed(saved, false);
    } catch {
      // no storage here: normal speed
    }
  }, []);
  const percent = Math.round(speed * 100);
  return (
    <div
      role="group"
      aria-label={t("label")}
      data-voice-speed={percent}
      className="flex flex-wrap items-center gap-2"
    >
      <span className="flex items-center gap-1.5 text-sm font-semibold">
        <Gauge aria-hidden className="size-4" />
        {t("label")}
      </span>
      <button
        type="button"
        aria-label={t("slower")}
        title={t("slower")}
        disabled={speed <= MIN_SPEED}
        onClick={() => setVoiceSpeed(speed - SPEED_STEP)}
        className={button}
      >
        <Minus aria-hidden className="size-4" />
      </button>
      <button
        type="button"
        aria-label={t("reset", { percent })}
        title={t("normal")}
        onClick={() => setVoiceSpeed(1)}
        className="min-h-10 min-w-16 rounded-full border-2 border-primary bg-primary px-3 text-sm font-bold text-primary-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span dir="ltr">{percent}%</span>
      </button>
      <button
        type="button"
        aria-label={t("faster")}
        title={t("faster")}
        disabled={speed >= MAX_SPEED}
        onClick={() => setVoiceSpeed(speed + SPEED_STEP)}
        className={button}
      >
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
  );
}
