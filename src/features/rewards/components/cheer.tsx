"use client";

import { Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { type Cheer as Kind, playCheer } from "../sounds";
import { CheerShow } from "./cheer-show";
import "./cheer.css";

const PIECES = ["⭐", "✨", "🎉", "⭐", "💫", "✨", "🌟", "🎊", "⭐", "✨", "💫", "🌟"];

/**
 * The moment after a practice check: stars and a bright sound for a strong score, warm
 * encouragement and a hopeful sound with a tip for a low one. Never a buzzer, never the score
 * alone. The sound can be replayed, and the words say the same thing for anyone who can't hear it.
 * `tip` replaces the general "how to do better" line (speaking: listen again, then copy).
 */
export function Cheer({ score, tip }: { score: number; tip?: string }) {
  const t = useTranslations("Rewards");
  const kind: Kind = score >= 80 ? "great" : score >= 50 ? "good" : "tryAgain";
  const lines = Object.values(t.raw(`cheer.${kind}`) as Record<string, string>);
  // A different praise each time (picked once, when the moment appears).
  const [pick] = useState(() => Math.floor(Math.random() * 1000));
  const line = lines[pick % lines.length] ?? "";
  const tips = Object.values(t.raw("cheer.tips") as Record<string, string>);
  const help = kind === "tryAgain" ? (tip ?? tips[pick % tips.length] ?? "") : "";
  const [show, setShow] = useState(true);
  const done = useCallback(() => setShow(false), []);

  useEffect(() => {
    playCheer(kind);
  }, [kind]);

  return (
    <div className="cheer relative flex flex-col items-center gap-2" data-cheer={kind}>
      {show && <CheerShow kind={kind} line={line} tip={help} onDone={done} />}
      {kind === "great" && (
        <div aria-hidden className="cheer-burst">
          {PIECES.map((p, i) => (
            <span key={i} style={{ "--n": i } as React.CSSProperties}>
              {p}
            </span>
          ))}
        </div>
      )}
      <p role="status" className="cheer-line text-3xl font-extrabold" data-kind={kind}>
        {kind === "great" ? "🏆 " : kind === "good" ? "🌟 " : "💪 "}
        {line}
      </p>
      {help && (
        <p className="cheer-tip max-w-md rounded-2xl px-4 py-2 text-center font-semibold">
          💡 {help}
        </p>
      )}
      <button
        type="button"
        onClick={() => playCheer(kind)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm text-muted-foreground hover:text-foreground"
      >
        <Volume2 aria-hidden className="size-4" />
        {t("cheer.replay")}
      </button>
    </div>
  );
}
