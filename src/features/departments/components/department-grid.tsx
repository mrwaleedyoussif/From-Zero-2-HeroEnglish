import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { type Audience, type Department, type Division, departmentHref } from "../catalog";
import { departmentIcon } from "../icons";
import { departmentsFor, departmentsForLearner } from "../states";
import "./department-grid.css";

/**
 * One audience's departments as colour cards: icon, name in both languages, what is inside,
 * and a "Soon" badge while the department has no content (visible, not clickable).
 */
export async function DepartmentGrid({
  audience,
  locale,
  linked = false,
  all,
  studentId,
  division,
  heading: Heading = "h3",
  stage,
}: {
  /** Open the lessons at one stage's levels (staff looking at young learners, teens, adults). */
  stage?: string;
  /** Only this division's departments (Exam Preparation, General English, the school's own). */
  division?: Division;
  /** A learner's own list: less whatever has been kept from this student. */
  studentId?: string;
  audience: Audience | "all";
  /** Staff who may see content get every department (see `allDepartments`). */
  all?: Department[];
  locale: "en" | "ar";
  /** Inside the app an open department leads to its units; on public pages it only says "open". */
  linked?: boolean;
  /** Card title level: "h2" right under a page's h1, "h3" (default) under a section heading. */
  heading?: "h2" | "h3";
}) {
  const other = locale === "ar" ? "en" : "ar";
  const t = await getTranslations({ locale, namespace: "Departments" });
  const o = await getTranslations({ locale: other, namespace: "Departments" });
  const listed =
    all ??
    (audience === "all"
      ? []
      : studentId
        ? await departmentsForLearner(audience, studentId)
        : await departmentsFor(audience));
  const departments = division ? listed.filter((d) => d.division === division) : listed;
  if (!departments.length) return null;

  return (
    <ul
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      data-departments={audience}
      data-division={division}
    >
      {departments.map((d, i) => {
        const Icon = departmentIcon(d.key);
        return (
          <li
            key={d.key}
            data-department={d.key}
            data-hue={d.hue}
            data-soon={d.soon || undefined}
            className="dept-card flex flex-col gap-3 rounded-2xl p-4"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="flex items-start gap-3">
              <span aria-hidden className="icon-tile size-12 rounded-xl [&_svg]:size-6">
                <Icon />
              </span>
              <Heading className="flex min-w-0 flex-1 flex-col text-base leading-tight font-bold">
                {t(`names.${d.key}`)}
                <span
                  lang={other}
                  dir={other === "ar" ? "rtl" : "ltr"}
                  className={`text-sm font-normal text-muted-foreground ${other === "ar" ? "text-left" : "text-right"}`}
                >
                  {o(`names.${d.key}`)}
                </span>
              </Heading>
              {d.soon ? (
                <span className="dept-soon shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                  {t("soon")}
                </span>
              ) : linked && departmentHref(d) ? (
                <Link
                  href={`${departmentHref(d)}${stage && d.strand ? `?stage=${stage}` : ""}`}
                  className="dept-soon inline-flex min-h-9 shrink-0 items-center rounded-full px-3 text-sm font-bold underline-offset-2 hover:underline"
                >
                  {t("open")} →
                </Link>
              ) : (
                <span className="dept-soon shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                  {t("open")}
                </span>
              )}
            </div>
            {d.inside && (
              <ul className="flex flex-wrap gap-1.5" aria-label={t("inside")}>
                {d.inside.map((p) => (
                  <li
                    key={p}
                    className="dept-part inline-flex gap-2 rounded-full px-2.5 py-1 text-xs font-medium"
                  >
                    <span>{t(`parts.${p}`)}</span>
                    <span lang={other} dir={other === "ar" ? "rtl" : "ltr"} className="opacity-80">
                      {o(`parts.${p}`)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
