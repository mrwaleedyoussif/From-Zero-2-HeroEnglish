import { getTranslations } from "next-intl/server";
import { levelName } from "../levels";
import type { ItemContent } from "../schema";
import type { AskedItem } from "../sitting";
import { RichText } from "./rich-text";

/** Every question with the taker's answer, the right answer and why, opened on request. */
export async function Review({
  asked,
  contents,
  locale,
}: {
  asked: readonly AskedItem[];
  contents: ReadonlyMap<string, ItemContent>;
  locale: string;
}) {
  const t = await getTranslations("FreeTest");
  return (
    <details
      className="z2h-auth fp-noprint rounded-3xl p-5 sm:p-6"
      data-tone="sky"
      data-free-review
    >
      <summary className="min-h-11 cursor-pointer text-lg font-bold">
        {t("review.title", { n: asked.length })}
      </summary>
      <ol className="mt-3 flex flex-col gap-3">
        {asked.map((a, i) => {
          const c = contents.get(a.id);
          if (!c) return null;
          const text = new Map(c.options.map((o) => [o.oid, o.text]));
          const why = locale === "ar" && c.why_ar ? c.why_ar : c.why;
          return (
            <li
              key={a.id}
              data-skill={a.skill}
              data-right={a.right}
              className="rounded-2xl border border-white/15 bg-white/5 p-3"
            >
              <p className="mb-1 flex flex-wrap items-center gap-2 text-sm">
                <span aria-hidden>{a.right ? "✅" : "❌"}</span>
                <span className="sr-only">{t(a.right ? "review.right" : "review.wrong")}</span>
                <strong>{i + 1}.</strong>
                <span className="fp-chip rounded-full px-2 text-xs font-bold">
                  {t(`skills.${a.skill}`)}
                </span>
                <span dir="ltr" className="text-xs text-[var(--z-soft)]">
                  {levelName(a.level)}
                </span>
              </p>
              <p lang="en" dir="ltr" className="text-start font-semibold whitespace-pre-line">
                <RichText text={c.stem} />
              </p>
              {!a.right && (
                <p className="mt-1 text-sm">
                  {t("review.yours")}{" "}
                  <span lang="en" dir="ltr" className="text-[#ffb4b4]">
                    {a.choice ? <RichText text={text.get(a.choice) ?? ""} /> : t("dontKnow")}
                  </span>
                </p>
              )}
              <p className="mt-1 text-sm">
                {t("review.correct")}{" "}
                <span lang="en" dir="ltr" className="font-semibold text-[#4ade9c]">
                  <RichText text={text.get(c.answer) ?? ""} />
                </span>
              </p>
              {why && <p className="mt-1 text-sm text-[var(--z-soft)]">{why}</p>}
            </li>
          );
        })}
      </ol>
    </details>
  );
}
