"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { UnitsImportResult } from "@/features/units/import";
import { loadMapPack } from "../actions";
import { MAP_KEYS } from "../pack";

/**
 * Owner: load the MAP Growth practice that comes with the app (Reading and Language Usage,
 * Grades 3–9), one grade at a time with a progress bar. Pressing again is safe.
 */
export function MapLoad() {
  const t = useTranslations("Map");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [result, setResult] = useState<UnitsImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    const total: UnitsImportResult = { imported: 0, unchanged: 0, issues: [] };
    try {
      for (const [i, key] of MAP_KEYS.entries()) {
        setDone(i);
        const r = await loadMapPack(key);
        if (!r.ok || !r.data) return setError(te(r.ok ? "failed" : r.error));
        total.imported += r.data.imported;
        total.unchanged += r.data.unchanged;
        total.issues.push(...r.data.issues);
      }
      setDone(MAP_KEYS.length);
      setResult(total);
      router.refresh();
    } catch {
      setError(te("failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4" data-map-load>
      <p className="font-semibold">{t("loadTitle")}</p>
      <p className="text-sm text-muted-foreground">{t("loadHelp")}</p>
      <div>
        <Button onClick={run} disabled={busy} variant="secondary">
          {busy ? t("loading") : t("load")}
        </Button>
      </div>
      {busy && done !== null && (
        <progress className="w-full" value={done} max={MAP_KEYS.length} aria-label={t("loading")} />
      )}
      {error && (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      )}
      {result && (
        <div role="status" data-map-loaded={result.imported + result.unchanged}>
          <p className="font-semibold">
            {t("loaded", { saved: result.imported, same: result.unchanged })}
          </p>
          {result.issues.length > 0 && (
            <ul className="list-disc ps-5 text-sm text-destructive">
              {result.issues.slice(0, 20).map((issue, i) => (
                <li key={i}>
                  {issue.file}: {issue.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
