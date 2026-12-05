import type { CSSProperties, ReactNode } from "react";

const R = 52;
const AROUND = 2 * Math.PI * R;

/** A coloured circle filled to `value` (0–100) with the result written inside it. */
export function Ring({
  value,
  label,
  children,
  skill,
  main,
  index = 0,
  size = "size-32",
}: {
  value: number;
  /** What the circle shows, for screen readers (the visible words are its children). */
  label: string;
  children: ReactNode;
  skill?: string;
  main?: "level" | "overall";
  index?: number;
  size?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      data-skill={skill}
      data-main={main}
      data-free-ring={skill ?? main}
      className={`fp-ring fp-pop relative shrink-0 ${size}`}
      style={{ "--i": index } as CSSProperties}
    >
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="fp-rainbow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5cc8ff" />
            <stop offset="0.5" stopColor="#b79cff" />
            <stop offset="1" stopColor="#ff8fa3" />
          </linearGradient>
        </defs>
        <circle className="track" cx="60" cy="60" r={R} />
        <circle
          className="fill"
          cx="60"
          cy="60"
          r={R}
          strokeDasharray={AROUND}
          strokeDashoffset={AROUND * (1 - Math.min(100, Math.max(3, value)) / 100)}
        />
      </svg>
      <div
        aria-hidden
        className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight"
      >
        {children}
      </div>
    </div>
  );
}
