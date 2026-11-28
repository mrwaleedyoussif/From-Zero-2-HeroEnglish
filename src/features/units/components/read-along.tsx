"use client";

import { useSyncExternalStore } from "react";
import { readingIndex, watchReading } from "../read-along";

/**
 * A text that lights up the word the voice is saying. `track` is the text's id, the same one
 * its Listen button plays under. "**word**" is shown in bold, as in the unit files.
 */
export function ReadAlong({ track, text }: { track: string; text: string }) {
  const index = useSyncExternalStore(
    watchReading,
    () => readingIndex(track),
    () => -1,
  );
  let word = -1;
  return text.split(/\*\*(.+?)\*\*/g).map((part, p) => {
    const tokens = part.split(/(\s+)/).map((token, i) => {
      if (!/[\p{L}\p{N}]/u.test(token)) return token;
      word++;
      return (
        <span
          key={i}
          data-word-now={word === index ? "" : undefined}
          className={word === index ? "read-now" : undefined}
        >
          {token}
        </span>
      );
    });
    return p % 2 ? <strong key={p}>{tokens}</strong> : <span key={p}>{tokens}</span>;
  });
}
