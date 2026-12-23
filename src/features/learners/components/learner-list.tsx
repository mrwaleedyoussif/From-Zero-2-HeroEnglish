import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { TextField } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { type LearnerFilters, listLearners, placeOptions } from "../list-queries";
import { placeLearners } from "../place-actions";
import { LearnerRow } from "./learner-row";
import { PlaceSelect } from "./place-select";

const FORM = "place-learners";

/**
 * Owner: every learner in one list, in a school or not. Tick some and move them to a class of
 * a school the Owner built, out of their class, or to one teacher.
 */
export async function LearnerList({
  filters,
  locale,
  readOnly,
}: {
  filters: LearnerFilters;
  locale: string;
  readOnly: boolean;
}) {
  const t = await getTranslations("OwnerLearners");
  const [{ learners, total }, options] = await Promise.all([listLearners(filters), placeOptions()]);
  const noClasses = options.schools.every((s) => s.classes.length === 0);
  return (
    <Card data-learner-list={total}>
      <CardHeader>
        <CardTitle>{t("listTitle")}</CardTitle>
        <CardDescription>{t("listHelp")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form method="get" className="flex flex-wrap items-end gap-3" data-learner-filter>
          <PlaceSelect
            name="in"
            label={t("show")}
            first={t("everyone")}
            options={options}
            locale={locale}
            value={filters.in}
          />
          <TextField idPrefix="learners" label={t("search")} name="q" defaultValue={filters.q} />
          <Button type="submit" variant="secondary">
            {t("showThem")}
          </Button>
        </form>
        {!readOnly && (
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3">
            <ActionForm
              id={FORM}
              action={placeLearners}
              successMessage="learnersMoved"
              className="flex flex-wrap items-end gap-3"
            >
              <PlaceSelect
                name="to"
                label={t("moveTo")}
                first={t("choosePlace")}
                options={options}
                locale={locale}
                teachers
              />
              <Button type="submit" data-place>
                {t("move")}
              </Button>
            </ActionForm>
            <p className="text-sm text-muted-foreground">
              {t("moveHelp")}{" "}
              <Link href="/owner/schools" className="font-semibold underline">
                {t(noClasses ? "buildFirst" : "build")}
              </Link>
            </p>
          </div>
        )}
        <p className="text-sm text-muted-foreground" role="status">
          {t("count", { shown: learners.length, total })}
        </p>
        <ul className="flex flex-col gap-2">
          {learners.map((l) => (
            <LearnerRow key={l.id} learner={l} form={FORM} locale={locale} readOnly={readOnly} />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
