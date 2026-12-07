"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import type { PickLesson } from "../queries";

const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-sm font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`;
const box =
  "flex min-h-11 items-center gap-2.5 rounded-xl border border-border bg-background px-3 py-2";
const MAX = 20;

/**
 * What to give: lessons found by typing part of a name, or by going down department, level
 * and unit. Ticked lessons stay in the list above while the teacher looks for more.
 */
export function LessonPicker({
  lessons,
  courses,
  first,
}: {
  lessons: PickLesson[];
  courses: { strand: string; name: string }[];
  first?: string;
}) {
  const t = useTranslations("AssignMany");
  const tu = useTranslations("Units");
  const start = lessons.find((x) => x.id === first);
  const [query, setQuery] = useState("");
  const [course, setCourse] = useState(start?.s);
  const [level, setLevel] = useState(start?.l);
  const [unit, setUnit] = useState(start?.u);
  const [picked, setPicked] = useState<readonly string[]>(start ? [start.id] : []);
  const byId = useMemo(() => new Map(lessons.map((x) => [x.id, x])), [lessons]);
  const courseName = (s: string) => courses.find((c) => c.strand === s)?.name ?? s;
  const name = (x: PickLesson) =>
    x.n === 0
      ? `${tu("unitN", { n: x.u })} · ${x.ut}`
      : x.n === 99
        ? tu("unitTest")
        : `${tu("lessonN", { n: x.n })}${x.t ? ` · ${x.t}` : ""}`;
  const full = (x: PickLesson) =>
    `${courseName(x.s)} · ${x.l} · ${x.n === 0 ? "" : `${tu("unitN", { n: x.u })}${x.ut ? ` (${x.ut})` : ""} · `}${name(x)}`;
  const flip = (id: string) =>
    setPicked((p) =>
      p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX ? [...p, id] : p,
    );

  const q = query.trim().toLowerCase();
  const inCourse = lessons.filter((x) => x.s === course);
  const levels = [...new Set(inCourse.map((x) => x.l))];
  const inLevel = inCourse.filter((x) => x.l === level);
  const grouped = inLevel.some((x) => x.n > 0);
  const units = [...new Map(inLevel.filter((x) => x.n > 0).map((x) => [x.u, x.ut])).entries()];
  const shown = q
    ? lessons.filter((x) => `${x.t} ${x.ut} ${x.id}`.toLowerCase().includes(q)).slice(0, 40)
    : grouped
      ? inLevel.filter((x) => x.n === 0 || x.u === unit)
      : inLevel;

  return (
    <fieldset className="flex flex-col gap-3" data-pick-lessons={picked.length}>
      <legend className="mb-1 text-lg font-bold">{t("what")}</legend>
      {picked.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label={t("chosen")}>
          {picked.map((id) => {
            const x = byId.get(id);
            return (
              <li key={id} className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-1.5">
                <input type="hidden" name="unit" value={id} />
                <span className="min-w-0 flex-1 text-sm font-semibold" dir="ltr">
                  {x ? full(x) : id}
                </span>
                <button
                  type="button"
                  onClick={() => flip(id)}
                  aria-label={t("remove")}
                  className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-muted"
                >
                  <X aria-hidden className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("findLesson")}
        aria-label={t("findLesson")}
        className="min-h-11 rounded-xl border border-input bg-background px-3"
      />
      {!q && (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("course")}>
            {courses.map((c) => (
              <button
                key={c.strand}
                type="button"
                data-pick-course={c.strand}
                aria-pressed={c.strand === course}
                onClick={() => {
                  setCourse(c.strand);
                  setLevel(undefined);
                  setUnit(undefined);
                }}
                className={chip(c.strand === course)}
              >
                {c.name}
              </button>
            ))}
          </div>
          {course && (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("level")}>
              {levels.map((l) => (
                <button
                  key={l}
                  type="button"
                  data-pick-level={l}
                  aria-pressed={l === level}
                  onClick={() => {
                    setLevel(l);
                    setUnit(undefined);
                  }}
                  className={chip(l === level)}
                >
                  {l}
                </button>
              ))}
            </div>
          )}
          {level && units.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("unit")}>
              {units.map(([n, title]) => (
                <button
                  key={n}
                  type="button"
                  data-pick-unit={n}
                  aria-pressed={n === unit}
                  onClick={() => setUnit(n)}
                  className={chip(n === unit)}
                >
                  {tu("unitN", { n })}
                  {title ? ` · ${title}` : ""}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {q && shown.length === 0 && <p className="text-sm text-muted-foreground">{t("none")}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {shown.map((x) => (
          <label key={x.id} className={box}>
            <input
              type="checkbox"
              className="size-5"
              data-pick-lesson={x.id}
              checked={picked.includes(x.id)}
              onChange={() => flip(x.id)}
            />
            <span dir="ltr" className="text-sm">
              {q ? full(x) : name(x)}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
