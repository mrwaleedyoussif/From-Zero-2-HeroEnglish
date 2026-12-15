"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { leaveFree, startFree } from "../actions";
import { type Age, AGES, LENGTH_STEP, MAX_LENGTH, MIN_LENGTH, timeAllowed } from "../levels";

/** Choose how long the test is (60 to 150 questions) and start it. No account is asked for. */
export function StartForm({ underWay }: { underWay?: { n: number; total: number } }) {
  const t = useTranslations("FreeTest");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [length, setLength] = useState(MIN_LENGTH);
  const [listening, setListening] = useState(true);
  const [age, setAge] = useState<Age | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    if (!age) return setError(t("age.first"));
    setBusy(true);
    setError(null);
    const r = await startFree({ length, listening, age });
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
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold">{t("age.title")}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {AGES.map((a) => (
            <label
              key={a}
              data-on={age === a}
              className="fp-option flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-4 py-2.5"
            >
              <input
                type="radio"
                name="fp-age"
                value={a}
                checked={age === a}
                onChange={() => setAge(a)}
                className="size-5 accent-[#e2bd72]"
                data-free-age={a}
              />
              <span>{t(`age.${a}`)}</span>
            </label>
          ))}
        </div>
        <p className="text-sm text-[var(--z-soft)]">{t("age.hint")}</p>
      </fieldset>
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
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-[#e2bd72]"
          checked={listening}
          onChange={(e) => setListening(e.target.checked)}
          data-free-listening
        />
        <span>{t("listening")}</span>
      </label>
      {error && (
        <p role="alert" className="font-semibold text-[#ffb4b4]">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy} className="min-h-12 text-base" data-free-start>
        {busy ? t("starting") : t("start")}
      </Button>
    </form>
  );
}
