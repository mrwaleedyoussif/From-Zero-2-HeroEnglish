import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { saveLearnerGroup } from "../actions";
import { GROUPS, groupTop } from "../groups";
import { learnerGroup } from "../queries";

/**
 * Owner, on a learner's page: their General English group (which levels their lessons show).
 * By default it follows their grade, or the age given in the placement test. The page has checked the right.
 */
export async function GroupForm({ userId }: { userId: string }) {
  const t = await getTranslations("Departments");
  const { group, byHand, auto } = await learnerGroup(userId);
  return (
    <section
      className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
      data-learner-group={group}
      data-by-hand={byHand ? "yes" : "no"}
    >
      <h2 className="text-lg font-bold">{t("groupForm.title")}</h2>
      <p className="text-sm text-muted-foreground">{t("groupForm.help")}</p>
      <ActionForm action={saveLearnerGroup} resetOnSuccess={false} className="flex flex-wrap gap-3">
        <input type="hidden" name="user" value={userId} />
        <select
          name="group"
          defaultValue={byHand ? group : ""}
          aria-label={t("groupForm.title")}
          className="min-h-11 rounded-xl border border-input bg-background px-3 text-sm"
        >
          <option value="">
            {auto
              ? t(auto.from === "grade" ? "groupForm.byGrade" : "groupForm.byAge", {
                  group: t(`group.${auto.group}`),
                })
              : t("groupForm.noAge")}
          </option>
          {GROUPS.map((g) => (
            <option key={g} value={g}>
              {t(`group.${g}`)} · Pre-A1 – {groupTop(g)}
            </option>
          ))}
        </select>
        <Button type="submit" data-learner-group-save>
          {t("groupForm.save")}
        </Button>
      </ActionForm>
    </section>
  );
}
