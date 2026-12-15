"use client";

import { Rocket } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { LEVELS } from "@/features/units/schema";
import { useRouter } from "@/i18n/navigation";
import { chooseStartLevel } from "../choose-actions";
import type { StartChoice } from "../start-level";

/**
 * After the test: "We suggest you start at B1". One tap starts there; the learner may pick
 * another level instead. Either way the courses open at that level.
 */
export function StartLevel({ choice }: { choice: StartChoice }) {
  const t = useTranslations("FreeTest.start");
  const router = useRouter();
  const [other, setOther] = useState(choice.chosen ?? choice.suggested);
  const [pending, start] = useTransition();
  const go = (level: string | null) =>
    start(async () => {
      const r = await chooseStartLevel({ attempt: choice.attempt, level });
      if (!r.ok) return void toast.error(t("failed"));
      router.push("/home");
    });

  return (
    <section
      className="z2h-auth z2h-rise fp-noprint flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
      data-tone="violet"
      data-start-level={choice.suggested}
    >
      <div className="flex items-center gap-4">
        <span
          aria-hidden
          className="z2h-auth-icon flex size-14 shrink-0 items-center justify-center rounded-2xl"
        >
          <Rocket className="size-7" />
        </span>
        <div>
          <h2 className="text-xl font-extrabold">
            {t.rich("title", {
              level: () => (
                <bdi dir="ltr" className="text-[#fcd34d]">
                  {choice.suggested}
                </bdi>
              ),
            })}
          </h2>
          <p className="text-[var(--z-soft)]">{t("lead")}</p>
        </div>
      </div>
      {choice.chosen && choice.chosen !== choice.suggested && (
        <p className="font-semibold" data-chosen-level={choice.chosen}>
          {t.rich("chosen", { level: () => <bdi dir="ltr">{choice.chosen}</bdi> })}
        </p>
      )}
      <button
        type="button"
        onClick={() => go(null)}
        disabled={pending}
        className="inline-flex min-h-12 w-fit items-center rounded-full bg-[#fcd34d] px-6 font-bold text-[#0e223d] disabled:opacity-60"
        data-start-suggested
      >
        <span>{t.rich("go", { level: () => <bdi dir="ltr">{choice.suggested}</bdi> })}</span>
      </button>
      <details className="rounded-2xl bg-white/5 p-3">
        <summary className="cursor-pointer font-semibold">{t("other")}</summary>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            {t("pick")}
            <select
              value={other}
              onChange={(e) => setOther(e.target.value)}
              className="min-h-11 rounded-xl border border-white/25 bg-[#1b3157] px-3 text-white"
              dir="ltr"
              data-pick-level
            >
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => go(other)}
            disabled={pending}
            className="inline-flex min-h-11 items-center rounded-full border border-white/25 bg-[#1b3157] px-5 font-semibold text-white disabled:opacity-60"
            data-start-other
          >
            {t("goOther")}
          </button>
        </div>
      </details>
    </section>
  );
}
