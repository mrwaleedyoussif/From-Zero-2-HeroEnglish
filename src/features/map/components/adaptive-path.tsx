import { type Asked, bandOf } from "../adaptive";

const STEP = 18;
const ROW = 26;
const LEFT = 44;

/**
 * How a sitting moved: one mark per question, higher for a harder question. A right answer is
 * a filled dot, a wrong one a cross, so the picture does not depend on colour.
 */
export function AdaptivePath({ asked, label }: { asked: Asked[]; label: string }) {
  if (asked.length === 0) return null;
  const levels = asked.map((a) => a.level);
  const [low, high] = [Math.min(...levels), Math.max(...levels)];
  const width = LEFT + asked.length * STEP + 8;
  const height = (high - low + 1) * ROW + 12;
  const x = (i: number) => LEFT + i * STEP + STEP / 2;
  const y = (level: number) => (high - level) * ROW + ROW / 2 + 6;
  const rows = Array.from({ length: high - low + 1 }, (_, i) => high - i);
  return (
    <div dir="ltr" className="overflow-x-auto">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="max-w-none"
        data-adaptive-path={asked.length}
      >
        {rows.map((level) => (
          <g key={level}>
            <line
              x1={LEFT}
              x2={width}
              y1={y(level)}
              y2={y(level)}
              className="stroke-border"
              strokeDasharray="2 4"
            />
            <text
              x={LEFT - 6}
              y={y(level) + 4}
              textAnchor="end"
              className="fill-current text-[11px]"
            >
              {bandOf(level).low}
            </text>
          </g>
        ))}
        <polyline
          fill="none"
          className="stroke-muted-foreground"
          strokeWidth={1.5}
          points={asked.map((a, i) => `${x(i)},${y(a.level)}`).join(" ")}
        />
        {asked.map((a, i) =>
          a.right ? (
            <circle key={a.id} cx={x(i)} cy={y(a.level)} r={5} className="fill-success" />
          ) : (
            <g key={a.id} className="stroke-destructive" strokeWidth={2.5} strokeLinecap="round">
              <line x1={x(i) - 4} y1={y(a.level) - 4} x2={x(i) + 4} y2={y(a.level) + 4} />
              <line x1={x(i) - 4} y1={y(a.level) + 4} x2={x(i) + 4} y2={y(a.level) - 4} />
            </g>
          ),
        )}
      </svg>
    </div>
  );
}
