/**
 * Short feedback sounds made in the browser (no files). A strong score gets a little fanfare
 * (a rising run, a full chord and a sparkle on top), a good one a bright chime, and "try again"
 * three soft notes that climb, to lift the learner up: never a buzzer.
 */
type Note = readonly [frequency: number, at: number, length: number];

const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, E6 = 1318.51, G6 = 1567.98, C7 = 2093; // prettier-ignore
const TUNES: Record<"great" | "good" | "tryAgain", readonly Note[]> = {
  great: [
    [C5, 0, 0.18],
    [E5, 0.1, 0.18],
    [G5, 0.2, 0.18],
    [C6, 0.3, 0.3],
    // The chord, held.
    [C5, 0.5, 1.2],
    [E5, 0.5, 1.2],
    [G5, 0.5, 1.2],
    [C6, 0.5, 1.2],
    // Sparkle.
    [E6, 0.62, 0.25],
    [G6, 0.72, 0.25],
    [C7, 0.82, 0.4],
    [G6, 0.95, 0.25],
    [C7, 1.05, 0.5],
  ],
  good: [
    [G5, 0, 0.25],
    [C6, 0.12, 0.25],
    [E6, 0.24, 0.5],
    [C6, 0.24, 0.6],
    [G6, 0.4, 0.4],
  ],
  // Hopeful, not sad: three soft notes that climb, like "you can do it".
  tryAgain: [
    [392, 0, 0.45],
    [523.25, 0.2, 0.45],
    [659.25, 0.4, 0.9],
    [523.25, 0.4, 0.9],
  ],
};

export type Cheer = keyof typeof TUNES;

/** Sound is off when the learner switched it off on the home page. */
export function soundOn(): boolean {
  try {
    return localStorage.getItem("z2h-muted") !== "1";
  } catch {
    return true;
  }
}

export function playCheer(kind: Cheer): void {
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx || !soundOn()) return;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = kind === "tryAgain" ? 0.06 : 0.09;
  master.connect(ctx.destination);
  // A short echo makes the bright tunes ring like a hall.
  if (kind !== "tryAgain") {
    const echo = ctx.createDelay();
    const back = ctx.createGain();
    echo.delayTime.value = 0.16;
    back.gain.value = 0.28;
    master.connect(echo).connect(back).connect(echo);
    back.connect(ctx.destination);
  }
  const start = ctx.currentTime + 0.03;
  let end = 0;
  for (const [frequency, at, length] of TUNES[kind]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === "tryAgain" ? "sine" : frequency > 1200 ? "sine" : "triangle";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start + at);
    gain.gain.exponentialRampToValueAtTime(1, start + at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + at + length);
    osc.connect(gain).connect(master);
    osc.start(start + at);
    osc.stop(start + at + length + 0.05);
    end = Math.max(end, at + length);
  }
  window.setTimeout(() => void ctx.close(), (end + 1.5) * 1000);
}
