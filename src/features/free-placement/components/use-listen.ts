"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { type Capture, startCapture } from "@/features/units/components/voice-capture";

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence?: number }>> }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type Ctor = new () => Recognition;
const engine = (): Ctor | null => {
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
const never = () => () => {};

export interface Heard {
  transcript: string;
  seconds: number;
  /** How sure the browser was of the words (0–1), when it says. */
  confidence: number | null;
  /** A link to play the recording back on this device (computers only); never uploaded. */
  playback: string | null;
}

/**
 * Listen until the learner presses Stop: the browser writes down the words and, on computers,
 * records the voice so the learner can hear themselves. Nothing leaves the device here.
 */
export function useListen(onDone: (heard: Heard) => void) {
  const supported = useSyncExternalStore(
    never,
    () => engine() !== null,
    () => true,
  );
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const capture = useRef<Promise<Capture | null> | null>(null);
  const said = useRef<{ text: string; sure: number[] }>({ text: "", sure: [] });
  const began = useRef(0);

  const finish = async () => {
    setListening(false);
    const voice = await (await capture.current)?.stop();
    capture.current = null;
    const { text, sure } = said.current;
    onDone({
      transcript: text.trim(),
      seconds: (Date.now() - began.current) / 1000,
      confidence: sure.length ? sure.reduce((a, b) => a + b, 0) / sure.length : null,
      playback: voice?.url ?? null,
    });
  };
  const start = () => {
    const Engine = engine();
    if (!Engine) return;
    said.current = { text: "", sure: [] };
    began.current = Date.now();
    capture.current = startCapture();
    const r = new Engine();
    r.lang = "en-US";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      const best = Array.from(e.results, (x) => x[0]);
      said.current = {
        text: best.map((x) => x?.transcript ?? "").join(" "),
        sure: best.flatMap((x) => (x?.confidence ? [x.confidence] : [])),
      };
    };
    r.onend = () => void finish();
    r.onerror = () => setListening(false); // onend follows and finishes
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };
  const stop = () => rec.current?.stop();
  return { supported, listening, start, stop };
}
