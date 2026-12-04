import { ClipboardCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { allDepartments } from "@/features/departments/states";
import { assignableLessons } from "@/features/learning/teacher/queries";
import { assignLessons } from "@/features/learning/teacher/assign-actions";
import { Link } from "@/i18n/navigation";
import type { Actor } from "@/lib/auth/session";
import { classesForStudent } from "../given-work";
import { strandUnits } from "../queries";
import { recommendCourse, recommendUnit } from "../recommend-actions";
import { courseLabel } from "../recommended";
import { LEVELS } from "../schema";
import { GiveWhen as When } from "./give-when";
import { UnitPanel } from "./unit-panel";
import { GivenList } from "./given-list";

export const GIVE_KINDS = ["lesson", "unit", "skill"] as const;
export type GiveKind = (typeof GIVE_KINDS)[number];

const field = "min-h-11 rounded-xl border border-input bg-background px-3 font-normal";
const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-sm font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`;

/**
 * On a student's page: give them a lesson, a unit or a whole department (a skill), as a
 * suggestion or as required work with a date. Below it, what they were already given.
 */
export async function GiveWork({
  actor,
  studentId,
  here,
  kind,
  course,
  locale,
}: {
  actor: Actor;
  studentId: string;
  here: string;
  kind: GiveKind;
  course?: string;
  locale: string;
}) {
  const t = await getTranslations("GiveWork");
  const classes = await classesForStudent(actor, studentId);
  const cls = classes[0];
  const strands = [
    ...new Set(allDepartments().flatMap((d) => d.strands ?? (d.strand ? [d.strand] : []))),
  ];
  const courses = await Promise.all(
    strands.map(async (s) => ({ strand: s, name: await courseLabel(s, null, locale) })),
  );
  const chosen = strands.includes(course ?? "") ? course : undefined;
  const units = chosen && kind !== "lesson" ? await strandUnits(actor, chosen) : [];
  const levels = LEVELS.filter((l) => units.some((u) => u.level === l));
  const lessons = kind === "lesson" ? await assignableLessons(actor) : [];
  const href = (k: GiveKind, c?: string) => `${here}?give=${k}${c ? `&course=${c}` : ""}#give-work`;
  const hidden = cls && (
    <>
      <input type="hidden" name="class_id" value={cls.id} />
      {kind === "lesson" ? (
        <input type="hidden" name="target" value={`student:${studentId}`} />
      ) : (
        <input type="hidden" name="student" value={studentId} />
      )}
    </>
  );

  return (
    <div id="give-work" className="scroll-mt-24">
      <UnitPanel hue="violet" icon={ClipboardCheck} title={t("title")} part="give-work">
        {!cls ? (
          <p className="text-sm text-muted-foreground" data-no-class>
            {t("noClass")}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <nav aria-label={t("what")} className="flex flex-wrap gap-2">
              {GIVE_KINDS.map((k) => (
                <Link key={k} href={href(k, chosen)} data-give={k} className={chip(k === kind)}>
                  {t(`kinds.${k}`)}
                </Link>
              ))}
            </nav>
            {kind !== "lesson" && (
              <nav aria-label={t("course")} className="flex flex-wrap gap-2">
                {courses.map((c) => (
                  <Link
                    key={c.strand}
                    href={href(kind, c.strand)}
                    data-give-course={c.strand}
                    className={chip(c.strand === chosen)}
                  >
                    {c.name}
                  </Link>
                ))}
              </nav>
            )}
            {kind === "lesson" &&
              (lessons.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noLessons")}</p>
              ) : (
                <ActionForm
                  action={assignLessons}
                  className="flex flex-col gap-3"
                  successMessage="assigned"
                >
                  {hidden}
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    {t("kinds.lesson")}
                    <select name="lesson_id" required className={field}>
                      {lessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.code} · {locale === "ar" ? l.title_ar : l.title_en}
                        </option>
                      ))}
                    </select>
                  </label>
                  <When lesson />
                  <Button type="submit" className="self-start" data-give-send>
                    {t("send")}
                  </Button>
                </ActionForm>
              ))}
            {kind !== "lesson" && !chosen && (
              <p className="text-sm text-muted-foreground">{t("pickCourse")}</p>
            )}
            {kind !== "lesson" && chosen && units.length === 0 && (
              <p className="text-sm text-muted-foreground">{t("noUnits")}</p>
            )}
            {kind !== "lesson" && chosen && units.length > 0 && (
              <ActionForm
                action={kind === "unit" ? recommendUnit : recommendCourse}
                className="flex flex-col gap-3"
                successMessage="recommended"
              >
                {hidden}
                {kind === "unit" ? (
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    {t("kinds.unit")}
                    <select name="unit" required className={field}>
                      {levels.map((level) => (
                        <optgroup key={level} label={level}>
                          {units
                            .filter((u) => u.level === level)
                            .map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.title}
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    {t("level")}
                    <input type="hidden" name="strand" value={chosen} />
                    <select name="level" className={field}>
                      <option value="">{t("wholeCourse")}</option>
                      {levels.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <When lesson={false} />
                <Button type="submit" className="self-start" data-give-send>
                  {t("send")}
                </Button>
              </ActionForm>
            )}
          </div>
        )}
        <GivenList studentId={studentId} locale={locale} />
      </UnitPanel>
    </div>
  );
}
