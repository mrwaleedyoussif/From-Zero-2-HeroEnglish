import { getTranslations } from "next-intl/server";
import { getActor } from "@/lib/auth/session";
import { isVisible } from "@/lib/visibility/server";
import { answersOf, ownSitting, tasksReady, writingPrice } from "../task-queries";
import { SPEAKING_TRIES, taskPictures } from "../tasks";
import { SpeakingTask } from "./speaking-task";
import { WritingTask } from "./writing-task";

/**
 * Result page, for the learner who took the test: an optional writing task (corrected once the
 * paid request is approved) and speaking task (marked at once), both at their level and age.
 */
export async function TasksPanel({ attempt }: { attempt: string }) {
  const actor = await getActor();
  if (!actor) return null;
  const [writing, speaking] = await Promise.all([
    isVisible(actor, "feature.freeWriting"),
    isVisible(actor, "feature.freeSpeaking"),
  ]);
  if (!writing && !speaking) return null;
  const own = await ownSitting(actor, attempt);
  if (!own || !(await tasksReady())) return null;
  const [answers, price, t] = await Promise.all([
    answersOf(attempt),
    writingPrice(),
    getTranslations("FreeTest.tasks"),
  ]);
  const w = own.tasks.writing;
  const s = own.tasks.speaking;
  const wa = answers.writing;
  const sa = answers.speaking;
  return (
    <section className="fp-noprint flex flex-col gap-4" data-free-tasks>
      <div>
        <h2 className="text-xl font-bold">{t("title")}</h2>
        <p className="text-sm text-[var(--z-soft)]">{t("intro", { price })}</p>
      </div>
      {writing && w && (
        <WritingTask
          attempt={attempt}
          price={wa?.price ?? price}
          status={wa?.status ?? null}
          text={wa?.answer ?? ""}
          marks={wa?.status === "marked" ? wa.marks : null}
          task={{
            title: w.title,
            prompt: w.prompt,
            promptAr: w.prompt_ar,
            include: w.include,
            length: w.length,
            sample: wa?.status === "marked" ? w.sample : null,
          }}
        />
      )}
      {speaking && s && (
        <SpeakingTask
          attempt={attempt}
          left={Math.max(0, SPEAKING_TRIES - (sa?.tries ?? 0))}
          transcript={sa?.answer ?? ""}
          marks={sa?.status === "marked" ? sa.marks : null}
          task={{
            title: s.title,
            asks: s.asks.length ? s.asks : [s.prompt].filter(Boolean),
            follow: s.follow,
            time: s.time,
            pictures: taskPictures(s),
            sample: sa?.status === "marked" ? s.sample : null,
          }}
        />
      )}
    </section>
  );
}
