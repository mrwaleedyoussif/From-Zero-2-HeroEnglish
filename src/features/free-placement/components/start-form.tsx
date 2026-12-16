"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { leaveFree, startFree } from "../actions";
import {
  ageGroup,
  LENGTH_STEP,
  MAX_AGE,
  MAX_LENGTH,
  MIN_AGE,
  MIN_LENGTH,
  timeAllowed,
} from "../levels";

/**
 * Give your age (it picks the question set: children, teenagers or adults) and how long the
 * test is (60 to 150 questions), then start. Every test covers all four skills.
 */
export function StartForm({
  underWay,
  lastAge,
}: {
  underWay?: { n: number; total: number };
  /** The age given in this learner's last test, to start from. */
  lastAge?: number | null;
}) {
  const t = useTranslations("FreeTest");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [length, setLength] = useState(MIN_LENGTH);
  const [years, setYears] = useState(lastAge ? String(lastAge) : "");
  const [busy, setBusy] = useState(false);
  const given = Number(years);
  const group =
    years && Number.isInteger(given) && given >= MIN_AGE && given <= MAX_AGE
      ? ageGroup(given)
      : null;
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    const age = Number(years);
    if (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE) return setError(t("age.first"));
    setBusy(true);
    setError(null);
    const r = await startFree({ length, years: age });
    if (r.ok) return router.push("/placement/test");
    setError(te(r.error));
    setBusy(false);
  };
  const leave = async () => {
    setBusy(true);
    await leaveFree();
    router.refresh();
    setBusy(false);
  };

  if (underWay)
    return (
      <div className="flex flex-col gap-3" data-free-resume>
        <p className="font-semibold">{t("resume", underWay)}</p>
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => router.push("/placement/test")}
            className="min-h-11"
            data-free-continue
          >
            {t("continue")}
          </Button>
          <Button onClick={leave} disabled={busy} variant="outline" className="min-h-11">
            {t("startOver")}
          </Button>
        </div>
      </div>
    );

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void start();
      }}
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="fp-age" className="font-semibold">
          {t("age.title")}
        </label>
        <div className="flex items-center gap-3">
          <input
            id="fp-age"
            type="number"
            inputMode="numeric"
            min={MIN_AGE}
            max={MAX_AGE}
            value={years}
            onChange={(e) => setYears(e.target.value)}
            className="h-12 w-24 rounded-xl border border-white/30 px-3 text-lg font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#e2bd72]"
            dir="ltr"
            required
            data-free-years
          />
          <span>{t("age.years")}</span>
        </div>
        {group && (
          <p className="font-semibold text-[#f6dc9c]" aria-live="polite" data-free-group={group}>
            {t("age.set", { group: t(`age.${group}`) })}
          </p>
        )}
        {group && group !== "A" && (
          <p className="text-sm font-semibold" data-free-child-top={group}>
            {t(group === "Y" ? "age.childTop" : "age.teenTop")}
          </p>
        )}
        <p className="text-sm text-[var(--z-soft)]">{t("age.hint")}</p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="fp-length" className="font-semibold">
          {t("howMany")}
        </label>
        <input
          id="fp-length"
          type="range"
          min={MIN_LENGTH}
          max={MAX_LENGTH}
          step={LENGTH_STEP}
          value={length}
          onChange={(e) => setLength(Number(e.target.value))}
          className="h-11 w-full accent-[#e2bd72]"
          data-free-length
        />
        <div className="flex justify-between text-xs text-[var(--z-soft)]" aria-hidden>
          <span dir="ltr">{MIN_LENGTH}</span>
          <span dir="ltr">{MAX_LENGTH}</span>
        </div>
        <output
          htmlFor="fp-length"
          className="text-lg font-extrabold text-[#f6dc9c]"
          data-free-chosen={length}
        >
          {t("lengthValue", { n: length, minutes: timeAllowed(length) / 60 })}
        </output>
        <p className="text-sm text-[var(--z-soft)]">{t("lengthHint")}</p>
      </div>
      <p className="text-sm text-[var(--z-soft)]">{t("allSkills")}</p>
      {error && (
        <p role="alert" className="font-semibold text-[#ffb4b4]">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy} className="min-h-12 text-base" data-free-start>
        {busy ? t("starting") : t("begin")}
      </Button>
    </form>
  );
}
