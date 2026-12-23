import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { removeLearner } from "@/features/roster/actions";
import { ConfirmForm } from "@/features/roster/components/confirm-form";
import { Link } from "@/i18n/navigation";
import { localName } from "@/lib/i18n-names";
import type { ListedLearner } from "../list-queries";
import { unassignLearner } from "../teacher-actions";

/** One learner: tick to move, where they are now, what they see, remove. */
export async function LearnerRow({
  learner: l,
  form,
  locale,
  readOnly,
}: {
  learner: ListedLearner;
  /** The id of the "move to" form the tick belongs to. */
  form: string;
  locale: string;
  readOnly: boolean;
}) {
  const t = await getTranslations("OwnerLearners");
  const where = l.classes
    .map((c) => `${c.schools ? localName(c.schools, locale) : ""} · ${c.code}`)
    .join(", ");
  return (
    <li
      data-learner={l.email ?? l.username}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border p-3"
    >
      <label className="flex min-h-11 min-w-48 flex-1 items-center gap-3">
        {!readOnly && (
          <input type="checkbox" name="learner" value={l.id} form={form} className="size-5" />
        )}
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold">{l.name}</span>
          <span dir="ltr" className="truncate text-start text-xs text-muted-foreground">
            {l.username ?? l.email}
          </span>
        </span>
      </label>
      <span className="flex min-w-40 flex-1 flex-col text-sm" data-teachers={l.teachers.length}>
        {where || <span className="text-muted-foreground">{t("noClass")}</span>}
        {!where && l.teachers.length === 0 && (
          <span className="text-xs text-muted-foreground">{t("onlyYou")}</span>
        )}
        {l.teachers.map((x) => (
          <span key={x.id} className="flex flex-wrap items-center gap-2">
            {t("seenBy", { names: x.name })}
            {!readOnly && (
              <ActionForm action={unassignLearner}>
                <input type="hidden" name="learner" value={l.id} />
                <input type="hidden" name="teacher" value={x.id} />
                <Button type="submit" size="sm" variant="outline" data-unassign>
                  {t("takeBack")}
                </Button>
              </ActionForm>
            )}
          </span>
        ))}
      </span>
      {!readOnly && (
        <span className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="secondary">
            <Link href={`/owner/users/${l.id}#user-departments`} data-choose-sees>
              {t("chooseSees")}
            </Link>
          </Button>
          <ConfirmForm action={removeLearner} question={t("askLearner", { name: l.name })}>
            <input type="hidden" name="user_id" value={l.id} />
            <Button type="submit" size="sm" variant="outline" data-remove-learner={l.email}>
              {t("removeLearner")}
            </Button>
          </ConfirmForm>
        </span>
      )}
    </li>
  );
}
