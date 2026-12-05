import { CircleCheck, Lock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ProgressRing } from "@/components/progress-ring";
import { Link } from "@/i18n/navigation";
import { lessonTitle } from "../lessons";
import type { UnitCard as Card } from "../queries";

/**
 * One unit or lesson in a list: its score ring, name, and whether it is finished, locked or
 * recommended. A lesson inside a unit shows its lesson number instead of the course number.
 */
export async function UnitCard({
  strand,
  u,
  hash = "",
}: {
  strand: string;
  u: Card;
  hash?: string;
}) {
  const t = await getTranslations("Units");
  const of = u.lessonOf;
  const name = of ? lessonTitle(u.title) || t("unitTest") : u.title;
  const label = !of
    ? t("unitN", { n: u.unit })
    : of.test
      ? t("unitTest")
      : t("lessonN", { n: of.lesson });
  const number = !of ? String(u.unit) : of.test ? "✓" : String(of.lesson);
  if (u.locked)
    return (
      <div
        data-unit={u.id}
        data-locked
        className="unit-option flex min-h-16 items-center gap-3 rounded-xl p-3 opacity-60"
      >
        <span className="unit-chip flex size-[52px] shrink-0 items-center justify-center rounded-full">
          <Lock aria-hidden className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{name}</span>
          <span className="text-sm text-muted-foreground">{t("lockedHint")}</span>
        </span>
        <span className="sr-only">{t("locked")}</span>
      </div>
    );
  return (
    <Link
      href={`/student/units/${strand}/${u.id}${hash}`}
      data-unit={u.id}
      className="unit-option flex min-h-16 items-center gap-3 rounded-xl p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ProgressRing
        size={52}
        value={u.total ? (u.correct / u.total) * 100 : u.done ? 100 : 0}
        display={u.total ? `${u.correct}/${u.total}` : number}
        label={label}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        {of && <span className="text-xs font-bold text-muted-foreground">{label}</span>}
        <span className="font-semibold">{name}</span>
        {u.title_ar && (
          <span lang="ar" dir="rtl" className="text-sm text-muted-foreground">
            {u.title_ar}
          </span>
        )}
        {u.recommended && (
          <span
            data-recommended-unit
            className="unit-chip mt-1 self-start rounded-full px-2 text-xs font-bold"
          >
            ⭐ {t("recommend.badge")}
          </span>
        )}
      </span>
      {u.done && <CircleCheck aria-label={t("done")} className="size-6 shrink-0 text-success" />}
    </Link>
  );
}
