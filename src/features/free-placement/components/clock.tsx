"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

const two = (n: number) => String(n).padStart(2, "0");
export const clockText = (s: number) =>
  s >= 3600
    ? `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`
    : `${two(Math.floor(s / 60))}:${two(s % 60)}`;

/**
 * The time left, counted down from what the server said with this question. At zero it tells
 * the test once; the server decides whether the time is really over.
 */
export function Clock({ left, onEnd }: { left: number; onEnd: () => void }) {
  const t = useTranslations("FreeTest");
  const [now, setNow] = useState(left);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    const until = Date.now() + left * 1000;
    let told = false;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((until - Date.now()) / 1000));
      setNow(s);
      if (s === 0 && !told) {
        told = true;
        end.current();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [left]);

  const warn = now <= 60 ? 1 : now <= 300 ? 5 : 0;
  return (
    <span
      className="fp-clock inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-sm font-bold"
      data-low={warn > 0}
      data-free-clock={now}
    >
      <span aria-hidden>⏱</span>
      <span className="sr-only">{t("timeLeft")}</span>
      <span role="timer" dir="ltr" className="tabular-nums">
        {clockText(now)}
      </span>
      {warn > 0 && <span className="text-xs">{t("hurry")}</span>}
      <span className="sr-only" aria-live="polite">
        {warn > 0 ? t("minutesLeft", { n: warn }) : ""}
      </span>
    </span>
  );
}
