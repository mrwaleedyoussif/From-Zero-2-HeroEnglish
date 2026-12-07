import { Lock, Star } from "lucide-react";
import { getTranslations } from "next-intl/server";
import "./level-road.css";

export interface RoadStop {
  level: string;
  done: number;
  total: number;
  locked: boolean;
}

type Point = { x: number; y: number };

/** Where each stop sits (0–100 both ways): across and zigzag, or down and zigzag on phones. */
const across = (i: number, n: number): Point => ({ x: ((i + 0.5) / n) * 100, y: i % 2 ? 66 : 30 });
const down = (i: number, n: number): Point => ({ x: i % 2 ? 72 : 28, y: ((i + 0.5) / n) * 100 });

/** A smooth bend from one stop to the next. */
const bend = (a: Point, b: Point, wide: boolean) => {
  const m = wide ? (a.x + b.x) / 2 : (a.y + b.y) / 2;
  return wide
    ? `M${a.x} ${a.y} C${m} ${a.y} ${m} ${b.y} ${b.x} ${b.y}`
    : `M${a.x} ${a.y} C${a.x} ${m} ${b.x} ${m} ${b.x} ${b.y}`;
};

/**
 * The levels of a course as a golden road: a stop for each level, gold up to where the learner
 * is, a star on every finished level, a glow on the current one and a lock on closed ones.
 * Each stop leads to its level below.
 */
export async function LevelRoad({ stops, current }: { stops: RoadStop[]; current?: string }) {
  const t = await getTranslations("Units");
  const n = stops.length;
  if (n < 2) return null;
  const at = Math.max(
    0,
    stops.findIndex((s) => s.level === current),
  );
  const done = stops.reduce((sum, s) => sum + s.done, 0);
  const total = stops.reduce((sum, s) => sum + s.total, 0);

  const road = (wide: boolean) => {
    const place = wide ? across : down;
    return (
      <div
        data-road-layout={wide ? "across" : "down"}
        className={`level-road relative ${wide ? "h-44 max-sm:hidden" : "sm:hidden"}`}
        style={wide ? undefined : { height: `${n * 6.5}rem` }}
      >
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full rtl:-scale-x-100"
        >
          <defs>
            <linearGradient id={`gold-${wide ? "a" : "d"}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f6dc9c" />
              <stop offset="0.5" stopColor="#e2bd72" />
              <stop offset="1" stopColor="#b8860b" />
            </linearGradient>
          </defs>
          {stops.slice(1).map((s, i) => {
            const d = bend(place(i, n), place(i + 1, n), wide);
            const passed = i + 1 <= at;
            return passed ? (
              <g key={s.level}>
                <path d={d} className="road-gold" stroke={`url(#gold-${wide ? "a" : "d"})`} />
                <path d={d} className="road-shine" />
              </g>
            ) : (
              <path key={s.level} d={d} className="road-ahead" />
            );
          })}
        </svg>
        {stops.map((s, i) => {
          const p = place(i, n);
          const finished = s.total > 0 && s.done === s.total;
          const here = i === at;
          const label = t("road.stop", { level: s.level, done: s.done, total: s.total });
          return (
            <a
              key={s.level}
              href={`#level-${s.level.replace("+", "P")}`}
              aria-label={`${label}${here ? ` · ${t("road.here")}` : ""}`}
              aria-current={here ? "step" : undefined}
              data-road-stop={s.level}
              data-road-state={here ? "here" : finished ? "done" : s.locked ? "locked" : "open"}
              className="road-stop absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 outline-none rtl:translate-x-1/2"
              style={{ insetInlineStart: `${p.x}%`, top: `${p.y}%` }}
            >
              <span
                dir="ltr"
                className="road-disc flex size-14 items-center justify-center rounded-full text-base font-extrabold"
              >
                {finished ? (
                  <Star aria-hidden className="size-7 fill-[#fff7e0] text-[#7c5a12]" />
                ) : s.locked ? (
                  <Lock aria-hidden className="size-5" />
                ) : (
                  s.level
                )}
              </span>
              <span
                dir="ltr"
                className="road-label rounded-full px-2 text-xs font-bold whitespace-nowrap"
              >
                {finished || s.locked ? `${s.level} · ` : ""}
                {s.done}/{s.total}
              </span>
              {here && (
                <span className="road-here rounded-full px-2 text-[11px] font-bold whitespace-nowrap">
                  {t("road.here")}
                </span>
              )}
            </a>
          );
        })}
      </div>
    );
  };

  return (
    <nav
      aria-label={t("road.title")}
      data-level-road={n}
      className="level-road-card rounded-3xl p-4"
    >
      <p className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-lg font-extrabold">{t("road.title")}</span>
        <span className="text-sm font-semibold">{t("road.progress", { done, total })}</span>
      </p>
      {road(true)}
      {road(false)}
    </nav>
  );
}
