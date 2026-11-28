"use client";

import { Volume2 } from "lucide-react";
import { setReading, wordAtTime } from "../read-along";
import { speak, voiceSpeed } from "../voice";

let current: HTMLAudioElement | null = null;
let frame = 0;

/**
 * Play a recording, stopping whatever was playing; false when it cannot be played. With
 * `read` the words of that text light up as the recording goes.
 */
export function playRecording(
  src: string,
  onEnd?: () => void,
  read?: { track: string; text: string },
): boolean {
  try {
    stopSound();
    const audio = new Audio(src);
    current = audio;
    audio.playbackRate = voiceSpeed(); // the browser keeps the voice's pitch
    const done = () => {
      if (read && current === audio) setReading(null);
      onEnd?.();
    };
    audio.onended = done;
    if (read) {
      const tick = () => {
        if (current !== audio || audio.ended) return;
        if (audio.duration > 0 && !audio.paused)
          setReading(read.track, wordAtTime(read.text, audio.currentTime / audio.duration));
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    void audio.play().catch(done);
    return true;
  } catch {
    return false;
  }
}

export function stopSound(): void {
  cancelAnimationFrame(frame);
  current?.pause();
  current = null;
  window.speechSynthesis?.cancel();
  setReading(null);
}

/**
 * Plays an English word or sentence: the recorded audio when the Owner has provided it,
 * otherwise the device's own voice, at the learner's chosen speed. `natural` (vocabulary) is
 * not slowed for the unit's level.
 */
export function SpeakButton({
  text,
  label,
  src,
  natural,
  track,
}: {
  text: string;
  label: string;
  src?: string;
  natural?: boolean;
  /** The id of the text on screen (a ReadAlong) whose words light up while this plays. */
  track?: string;
}) {
  return (
    <button
      type="button"
      aria-label={`${label}: ${text}`}
      title={label}
      data-recorded={src ? "" : undefined}
      onClick={() => {
        if (src && playRecording(src, undefined, track ? { track, text } : undefined)) return;
        try {
          stopSound();
          speak(text, { natural, track });
        } catch {
          // no speech on this device: the written word is still there
        }
      }}
      className="unit-chip inline-flex size-9 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Volume2 aria-hidden className="size-4" />
    </button>
  );
}
