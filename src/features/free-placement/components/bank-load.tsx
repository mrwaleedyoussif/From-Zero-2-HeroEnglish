"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { type BankLoadResult, loadBank, saveFreeSettings } from "../bank-actions";
import { LEVELS } from "../levels";

/**
 * Owner: load the placement question bank that comes with the app, one level at a time with a
 * progress bar (pressing again is safe), and choose whether the free test is open and whether
 * it may use the printed level-test questions.
 */
export function BankLoad({
  count,
  open,
  levelTests,
}: {
  count: number;
  open: boolean;
  levelTests: boolean;
}) {
  const t = useTranslations("FreeTest.owner");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [result, setResult] = useState<BankLoadResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    const total: BankLoadResult = { saved: 0, same: 0, problems: [] };
    try {
      for (const [i, level] of LEVELS.entries()) {
        setDone(i);
        const r = await loadBank(level);
        if (!r.ok || !r.data) return setError(te(r.ok ? "failed" : r.error));
        total.saved += r.data.saved;
        total.same += r.data.same;
        total.problems.push(...r.data.problems);
      }
      setDone(LEVELS.length);
      setResult(total);
      router.refresh();
    } catch {
      setError(te("failed"));
    } finally {
      setBusy(false);
    }
  };
  const save = async (next: { open: boolean; levelTests: boolean }) => {
    setError(null);
    const r = await saveFreeSettings(next);
    if (!r.ok) setError(te(r.error));
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4" data-bank-load={count}>
      <p className="font-semibold">{t("title")}</p>
      <p className="text-sm text-muted-foreground">{t("help")}</p>
      <p className="text-sm">{t("count", { count })}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={run} disabled={busy} variant="secondary" data-bank-run>
          {busy ? t("loading") : t("load")}
        </Button>
        <Link href="/placement" className="text-sm font-semibold underline">
          {t("open")}
        </Link>
      </div>
      {busy && done !== null && (
        <progress className="w-full" value={done} max={LEVELS.length} aria-label={t("loading")} />
      )}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-5"
          checked={open}
          onChange={(e) => save({ open: e.target.checked, levelTests })}
        />
        {t("isOpen")}
      </label>
      <label className="flex min-h-11 items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-5 shrink-0"
          checked={levelTests}
          onChange={(e) => save({ open, levelTests: e.target.checked })}
        />
        <span>{t("levelTests")}</span>
      </label>
      {error && (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      )}
      {result && (
        <div role="status" data-bank-loaded={result.saved + result.same}>
          <p className="font-semibold">{t("loaded", { saved: result.saved, same: result.same })}</p>
          {result.problems.length > 0 && (
            <ul className="list-disc ps-5 text-sm text-destructive">
              {result.problems.slice(0, 20).map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
