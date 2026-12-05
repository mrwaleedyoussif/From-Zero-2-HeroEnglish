import { ChevronRight, MapPin } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { departmentHref } from "@/features/departments/catalog";
import { departmentOfStrand } from "@/features/departments/content-limit";
import { allDepartments } from "@/features/departments/states";
import { Link } from "@/i18n/navigation";
import type { LessonOf } from "../lessons";

/** Where the learner is: department, level, unit and lesson, above the lesson itself. */
export async function UnitTrail({
  strand,
  level,
  unit,
  title,
  lessonOf,
  map = false,
}: {
  strand: string;
  level: string;
  unit: number;
  title: string;
  lessonOf?: LessonOf | null;
  /** MAP practice is chosen by grade, not by level and unit. */
  map?: boolean;
}) {
  const t = await getTranslations("Units");
  const td = await getTranslations("Departments");
  const department = departmentOfStrand(allDepartments(), strand);
  const n = lessonOf ? lessonOf.unit : unit;
  const name = lessonOf ? lessonOf.title : title;
  const steps = map
    ? [title]
    : [
        t("level", { level }),
        `${t("unitN", { n })}${name ? ` · ${name}` : ""}`,
        ...(lessonOf ? [lessonOf.test ? t("unitTest") : t("lessonN", { n: lessonOf.lesson })] : []),
      ];
  const chip = "inline-flex min-h-8 items-center rounded-full bg-muted px-3 font-semibold";
  return (
    <nav aria-label={t("whereNav")} data-unit-trail>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm">
        <li className="inline-flex items-center gap-1.5">
          <MapPin aria-hidden className="size-4 text-primary" />
          {department && (
            <Link
              href={departmentHref(department) ?? `/student/units/${strand}`}
              className={`${chip} underline-offset-2 hover:underline`}
            >
              {td(`names.${department.key}`)}
            </Link>
          )}
        </li>
        {steps.map((s, i) => (
          <li key={s} className="inline-flex items-center gap-1.5">
            <ChevronRight aria-hidden className="size-4 text-muted-foreground rtl:rotate-180" />
            <span
              aria-current={i === steps.length - 1 ? "page" : undefined}
              className={i === steps.length - 1 ? `${chip} bg-primary/15` : chip}
            >
              {s}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
