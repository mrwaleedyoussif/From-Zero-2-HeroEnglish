import { getLocale, getTranslations } from "next-intl/server";
import type { Asked } from "@/features/map/adaptive";
import { AdaptivePath } from "@/features/map/components/adaptive-path";
import { MAP_SUBJECTS } from "@/features/map/pack";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/i18n-names";
import { type MonitorRow, monitorStudent } from "../queries";

const outOf = (sections: unknown) =>
  (Array.isArray(sections) ? (sections as { total?: number }[]) : []).reduce(
    (n, s) => n + (s.total ?? 0),
    0,
  ) || 100;

/** One student in detail: every unit worked on, every mock exam and adaptive MAP test sat. */
export async function StudentWork({ student }: { student: MonitorRow }) {
  const t = await getTranslations("Monitor");
  const locale = await getLocale();
  const tm = await getTranslations("Map");
  const { units, mocks, adaptive } = await monitorStudent(student.id);
  const latest = adaptive[0];
  return (
    <section
      data-student-work={student.id}
      className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
    >
      <h2 className="flex flex-wrap items-baseline gap-3 text-lg font-bold">
        {student.name}
        <Link href={`/teacher/groups/${student.id}`} className="text-sm font-normal underline">
          {t("profile")}
        </Link>
      </h2>
      <h3 className="font-semibold">{t("unitsTitle", { count: units.length })}</h3>
      {units.length === 0 && <p className="text-muted-foreground">{t("noWork")}</p>}
      <ul className="flex flex-col gap-1 text-sm">
        {units.map((u) => (
          <li key={u.unit_id} className="flex flex-wrap gap-x-3">
            <span>{u.completed_at ? "✅" : "⏳"}</span>
            <strong dir="auto">{u.course_units?.title ?? u.unit_id}</strong>
            <span className="text-muted-foreground">
              {u.course_units?.strand} {u.course_units?.level} · {u.correct}/{u.total} ·{" "}
              {formatDate(u.updated_at, locale)}
            </span>
          </li>
        ))}
      </ul>
      <h3 className="font-semibold">{t("mocksTitle", { count: mocks.length })}</h3>
      {mocks.length === 0 && <p className="text-muted-foreground">{t("noMocks")}</p>}
      <ul className="flex flex-col gap-1 text-sm">
        {mocks.map((m) => (
          <li key={m.id} className="flex flex-wrap gap-x-3">
            <strong>{m.mock_exams?.title ?? m.exam_id}</strong>
            <span className="text-muted-foreground">
              {m.score ?? 0}/{outOf(m.section_scores)} ·{" "}
              {m.finished_at ? formatDate(m.finished_at, locale) : ""}
            </span>
          </li>
        ))}
      </ul>
      {adaptive.length > 0 && (
        <>
          <h3 className="font-semibold">{t("adaptiveTitle", { count: adaptive.length })}</h3>
          <ul className="flex flex-col gap-1 text-sm" data-student-adaptive={adaptive.length}>
            {adaptive.map((a) => {
              const subject = MAP_SUBJECTS.find((s) => s === a.subject) ?? "reading";
              return (
                <li key={a.id} className="flex flex-wrap gap-x-3">
                  <strong>
                    {tm(`subjects.${subject}`)} · {tm("grade", { n: a.grade })}
                  </strong>
                  <span className="text-muted-foreground">
                    {tm("adaptive.ritShort", { rit: a.rit ?? 0 })} ·{" "}
                    {tm("adaptive.right", {
                      right: a.score ?? 0,
                      total: Array.isArray(a.items) ? a.items.length : 0,
                    })}{" "}
                    · {a.finished_at ? formatDate(a.finished_at, locale) : ""}
                  </span>
                </li>
              );
            })}
          </ul>
          {latest && Array.isArray(latest.items) && (
            <AdaptivePath asked={latest.items as unknown as Asked[]} label={tm("adaptive.path")} />
          )}
        </>
      )}
    </section>
  );
}
