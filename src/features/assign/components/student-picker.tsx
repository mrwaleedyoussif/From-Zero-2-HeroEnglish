"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { PickClass } from "../queries";

const box =
  "flex min-h-11 items-center gap-2.5 rounded-xl border border-border bg-background px-3 py-2";

/** Who gets the work: whole classes or single students of any class, found by typing a name. */
export function StudentPicker({ classes, first }: { classes: PickClass[]; first?: string }) {
  const t = useTranslations("AssignMany");
  const [query, setQuery] = useState("");
  const [whole, setWhole] = useState<ReadonlySet<string>>(new Set());
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => {
    const cls = first && classes.find((c) => c.students.some((s) => s.id === first));
    return new Set(cls ? [`${cls.id}:${first}`] : []);
  });
  const flip = (set: ReadonlySet<string>, key: string) => {
    const next = new Set(set);
    if (!next.delete(key)) next.add(key);
    return next;
  };
  const q = query.trim().toLowerCase();
  const count =
    picked.size + classes.filter((c) => whole.has(c.id)).reduce((n, c) => n + c.students.length, 0);

  return (
    <fieldset className="flex flex-col gap-3" data-pick-students={count}>
      <legend className="mb-1 text-lg font-bold">{t("who")}</legend>
      {[...whole].map((id) => (
        <input key={id} type="hidden" name="pick" value={`class:${id}`} />
      ))}
      {[...picked].map((key) => (
        <input key={key} type="hidden" name="pick" value={`student:${key}`} />
      ))}
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("findStudent")}
        aria-label={t("findStudent")}
        dir="auto"
        className="min-h-11 rounded-xl border border-input bg-background px-3"
      />
      <p className="text-sm font-semibold" aria-live="polite">
        {t("studentsChosen", { count })}
      </p>
      {classes.map((c) => {
        const shown = c.students.filter((s) => !q || s.name.toLowerCase().includes(q));
        if (q && shown.length === 0) return null;
        return (
          <details
            key={c.id}
            open={classes.length === 1 || !!q || [...picked].some((k) => k.startsWith(c.id))}
            className="rounded-xl border border-border p-3"
            data-pick-class={c.code}
          >
            <summary className="cursor-pointer font-semibold">
              {c.code} ({c.students.length})
            </summary>
            <div className="mt-2 flex flex-col gap-2">
              <label className={`${box} font-semibold`}>
                <input
                  type="checkbox"
                  className="size-5"
                  checked={whole.has(c.id)}
                  onChange={() => setWhole(flip(whole, c.id))}
                />
                {t("wholeClass", { name: c.code })}
              </label>
              {!whole.has(c.id) && (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {shown.map((s) => (
                    <label key={s.id} className={box}>
                      <input
                        type="checkbox"
                        className="size-5"
                        data-pick-student={s.id}
                        checked={picked.has(`${c.id}:${s.id}`)}
                        onChange={() => setPicked(flip(picked, `${c.id}:${s.id}`))}
                      />
                      {s.name}
                    </label>
                  ))}
                </div>
              )}
            </div>
          </details>
        );
      })}
    </fieldset>
  );
}
