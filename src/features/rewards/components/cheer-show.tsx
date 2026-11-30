"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Cheer } from "../sounds";

const COLOURS = ["#f2b330", "#e16378", "#278fc2", "#22c55e", "#a855f7", "#f97316", "#facc15"];
const PIECES = Array.from({ length: 70 }, (_, i) => ({
  // Spread over the width, each with its own fall, spin, colour and shape (fixed, not random,
  // so it looks the same every time and renders the same on server and browser).
  x: (i * 37) % 100,
  delay: (i % 10) * 0.07,
  fall: 1.6 + ((i * 7) % 10) / 10,
  spin: ((i * 53) % 720) - 360,
  colour: COLOURS[i % COLOURS.length],
  round: i % 3 === 0,
}));
const RAYS = 12;
const noChange = () => () => {};

/**
 * The big moment over the whole screen: confetti falls, a gold glow opens behind a trophy
 * (or a star), and the praise pops in large. A low score gets its own warm moment: a calm blue
 * glow, hearts and stars floating up, "💪" and what to try next. It closes by itself after a few seconds and never
 * blocks the page (taps go through); it is not shown to anyone who asked for reduced motion.
 */
export function CheerShow({
  kind,
  line,
  tip,
  onDone,
}: {
  kind: Cheer;
  line: string;
  /** For a low score: what to do next, shown under the encouragement. */
  tip?: string;
  onDone: () => void;
}) {
  const great = kind === "great";
  const lift = kind === "tryAgain";
  // Shown only in the browser, and only when the learner has not asked for less motion.
  const shown = useSyncExternalStore(
    noChange,
    () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(onDone, great ? 3700 : lift ? 4200 : 3100);
    return () => window.clearTimeout(timer);
  }, [shown, great, lift, onDone]);
  if (!shown) return null;
  return createPortal(
    <div aria-hidden data-cheer-show={kind} className="cheer-show">
      <div className="cheer-glow" />
      <div className="cheer-rays">
        {Array.from({ length: RAYS }, (_, i) => (
          <span key={i} style={{ "--r": `${(360 / RAYS) * i}deg` } as React.CSSProperties} />
        ))}
      </div>
      {(lift ? PIECES.slice(0, 24) : PIECES).map((p, i) => (
        <i
          key={i}
          className="cheer-confetti"
          style={
            {
              "--x": `${p.x}vw`,
              "--delay": `${p.delay}s`,
              "--fall": `${p.fall}s`,
              "--spin": `${p.spin}deg`,
              "--c": p.colour,
              borderRadius: p.round ? "50%" : "2px",
            } as React.CSSProperties
          }
        />
      ))}
      <div className="cheer-card">
        <span className="cheer-medal">{great ? "🏆" : lift ? "💪" : "🌟"}</span>
        <span className="cheer-big">{line}</span>
        {lift ? (
          tip && <span className="cheer-tip-big">💡 {tip}</span>
        ) : (
          <span className="cheer-stars">{great ? "⭐⭐⭐" : "⭐⭐"}</span>
        )}
      </div>
    </div>,
    document.body,
  );
}
