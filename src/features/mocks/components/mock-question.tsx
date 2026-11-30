"use client";

import { useTranslations } from "next-intl";
import { Rich } from "@/components/rich";
import type { PublicSection } from "../schema";

type Question = PublicSection["groups"][number]["questions"][number];

/**
 * One question of a mock: its choices are kept as soon as they are made. A "Choose TWO"
 * question takes that many letters, kept together in order ("c,d").
 */
export function MockQuestion({
  q,
  value,
  onChoose,
}: {
  q: Question;
  value: string;
  onChoose: (value: string) => void;
}) {
  const t = useTranslations("Mocks");
  const many = q.pick > 1;
  const chosen = value ? value.split(",") : [];
  const choose = (letter: string) => {
    if (!many) return onChoose(letter);
    if (chosen.includes(letter)) return onChoose(chosen.filter((l) => l !== letter).join(","));
    if (chosen.length < q.pick) onChoose([...chosen, letter].sort().join(","));
  };
  return (
    <li id={q.id} data-question={q.id} className="flex scroll-mt-40 flex-col gap-2">
      <p dir="ltr" className="text-start font-semibold whitespace-pre-line">
        {q.n}. <Rich text={q.stem} />
      </p>
      <div
        role={many ? "group" : "radiogroup"}
        aria-label={`${t("question")} ${q.n}`}
        className="grid gap-2 sm:grid-cols-2"
      >
        {Object.entries(q.options).map(([letter, text]) => (
          <button
            key={letter}
            type="button"
            role={many ? "checkbox" : "radio"}
            aria-checked={chosen.includes(letter)}
            onClick={() => choose(letter)}
            dir="ltr"
            className="min-h-11 rounded-xl border-2 border-border bg-background px-3 py-2 text-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring aria-checked:border-primary aria-checked:bg-primary/10 aria-checked:font-semibold"
          >
            {letter.toUpperCase()}. <Rich text={text} />
          </button>
        ))}
      </div>
    </li>
  );
}
