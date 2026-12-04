"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Rich } from "@/components/rich";
import { Button } from "@/components/ui/button";
import { MockQuestion } from "@/features/mocks/components/mock-question";
import { PassageDock } from "@/features/units/components/passage-dock";
import { useRouter } from "@/i18n/navigation";
import { answerAdaptive } from "../adaptive-actions";

export interface AdaptiveShown {
  id: string;
  n: number;
  stem: string;
  options: Record<string, string>;
  pick: number;
  text?: { title: string; paragraphs: string[] };
}

/**
 * The question on screen in an adaptive test: answer, press Next, and the server brings a
 * harder or an easier one. There is no going back, as in the real test.
 */
export function AdaptiveQuestion({
  attemptId,
  question,
  total,
}: {
  attemptId: string;
  /** Null when the question was removed from the bank: Next simply moves on. */
  question: AdaptiveShown | null;
  total: number;
}) {
  const t = useTranslations("Map");
  const router = useRouter();
  const [choice, setChoice] = useState("");
  const [pending, start] = useTransition();
  const ready = !question || choice.split(",").filter(Boolean).length === question.pick;
  const last = question?.n === total;
  const send = () =>
    start(async () => {
      const r = await answerAdaptive(attemptId, question?.id ?? "", choice || "a");
      if (!r.ok) return void toast.error(t("adaptive.notSaved"));
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4" data-adaptive-question={question?.id ?? ""}>
      {question && (
        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
          <p className="font-bold" data-adaptive-place={question.n}>
            {t("adaptive.place", { n: question.n, total })}
          </p>
          <progress
            className="h-2 w-full overflow-hidden rounded-full"
            max={total}
            value={question.n - 1}
            aria-label={t("adaptive.place", { n: question.n, total })}
          />
        </div>
      )}
      {question?.text && (
        <PassageDock
          className="lg:hidden"
          area="[data-adaptive-answer]"
          texts={[{ anchor: "[data-adaptive-text]", ...question.text }]}
        />
      )}
      <section
        className={`grid items-start gap-4 rounded-2xl border border-border bg-card p-5 ${question?.text ? "lg:grid-cols-2" : ""}`}
      >
        {question?.text && (
          <div
            dir="ltr"
            data-adaptive-text
            className="unit-sticky-text flex flex-col gap-2 text-start text-lg leading-relaxed"
          >
            <h3 className="font-bold">{question.text.title}</h3>
            {question.text.paragraphs.map((p, i) => (
              <p key={i} className="whitespace-pre-line">
                <Rich text={p} />
              </p>
            ))}
          </div>
        )}
        <div className="flex flex-col gap-4" data-adaptive-answer>
          {question ? (
            <ol>
              <MockQuestion q={question} value={choice} onChoose={setChoice} />
            </ol>
          ) : (
            <p className="text-muted-foreground">{t("adaptive.gone")}</p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" disabled={pending || !ready} onClick={send} data-adaptive-next>
              {last ? t("adaptive.finish") : t("adaptive.next")}
            </Button>
            {!ready && <p className="text-sm text-muted-foreground">{t("adaptive.chooseFirst")}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
