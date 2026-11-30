"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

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
 * (or a star), and the praise pops in large. It closes by itself after a few seconds and never
 * blocks the page (taps go through); it is not shown to anyone who asked for reduced motion.
 */
export function CheerShow({
  great,
  line,
  onDone,
}: {
  great: boolean;
  line: string;
  onDone: () => void;
}) {
  // Shown only in the browser, and only when the learner has not asked for less motion.
  const shown = useSyncExternalStore(
    noChange,
    () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(onDone, great ? 3700 : 3100);
    return () => window.clearTimeout(timer);
  }, [shown, great, onDone]);
  if (!shown) return null;
  return createPortal(
    <div aria-hidden data-cheer-show={great ? "great" : "good"} className="cheer-show">
      <div className="cheer-glow" />
      <div className="cheer-rays">
        {Array.from({ length: RAYS }, (_, i) => (
          <span key={i} style={{ "--r": `${(360 / RAYS) * i}deg` } as React.CSSProperties} />
        ))}
      </div>
      {PIECES.map((p, i) => (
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
        <span className="cheer-medal">{great ? "🏆" : "🌟"}</span>
        <span className="cheer-big">{line}</span>
        <span className="cheer-stars">{great ? "⭐⭐⭐" : "⭐⭐"}</span>
      </div>
    </div>,
    document.body,
  );
}
