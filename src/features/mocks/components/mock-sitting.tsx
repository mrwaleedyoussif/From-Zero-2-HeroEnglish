import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { latestAttempt, sectionEnds } from "../attempts";
import { mockAudio } from "../list";
import { type Mock, publicSection, questionsIn } from "../schema";
import { MockExam } from "./mock-exam";
import { MockResult } from "./mock-result";
import { StartMock } from "./start-mock";

/**
 * One mock exam for one learner: what to know before starting, then the sitting section by
 * section, then the result. Sections with a clock are timed; those without are not.
 */
export async function MockSitting({ mock, studentId }: { mock: Mock; studentId: string }) {
  const t = await getTranslations("Mocks");
  const attempt = await latestAttempt(studentId, mock);
  const timed = mock.sections.some((s) => s.minutes > 0);

  if (attempt && !attempt.finished_at) {
    const at = mock.sections.findIndex((s) => s.n === attempt.section);
    const section = mock.sections[at];
    if (!section) notFound();
    const tracks = section.groups.flatMap((g) => (g.track ? [g.track] : []));
    return (
      <MockExam
        key={`${attempt.id}-${section.n}`}
        attemptId={attempt.id}
        section={publicSection(section)}
        place={
          mock.sections.length > 1 ? t("place", { n: at + 1, total: mock.sections.length }) : ""
        }
        endsAt={sectionEnds(attempt, mock)}
        initial={attempt.answers}
        played={attempt.played}
        audio={await mockAudio(tracks)}
      />
    );
  }
  if (attempt?.finished_at)
    return (
      <>
        <MockResult mock={mock} attempt={attempt} />
        <div>
          <StartMock examId={mock.id} again />
        </div>
      </>
    );
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-bold">{t("before")}</h2>
      <ul className="flex flex-col gap-2">
        {mock.sections.map((s) => (
          <li key={s.n} className="flex justify-between gap-3 border-b border-border pb-2">
            <span>{s.name}</span>
            <span className="font-semibold">
              {s.minutes
                ? t("sectionLine", { q: questionsIn(s).length, m: s.minutes })
                : t("sectionOpen", { q: questionsIn(s).length })}
            </span>
          </li>
        ))}
      </ul>
      <ul className="flex list-disc flex-col gap-1 ps-5 text-sm">
        {timed ? (
          <>
            <li>{t("rule1")}</li>
            <li>{t("rule2")}</li>
            <li>{t("rule3")}</li>
          </>
        ) : (
          <>
            <li>{t("open1")}</li>
            <li>{t("open2")}</li>
            <li>{t("open3")}</li>
          </>
        )}
      </ul>
      <StartMock examId={mock.id} />
    </section>
  );
}
