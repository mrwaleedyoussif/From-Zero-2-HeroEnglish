import { Trash2, UserMinus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { roster } from "@/features/learning/teacher/queries";
import { Link } from "@/i18n/navigation";
import { canSomewhere } from "@/lib/auth/can";
import type { Actor } from "@/lib/auth/session";
import { removeClass, removeStudent } from "../actions";
import { removableClasses } from "../queries";
import { ConfirmForm } from "./confirm-form";

/**
 * Classes and their students, with the way to remove a student from a class or a whole class.
 * Shown in each staff gate; the list holds only the classes this member of staff may remove.
 */
export async function RosterManager({
  actor,
  basePath,
  wanted,
}: {
  actor: Actor;
  basePath: string;
  wanted: unknown;
}) {
  const t = await getTranslations("Roster");
  const classes = await removableClasses(actor);
  const cls = classes.find((c) => c.id === wanted) ?? classes[0];
  const schools = new Set(classes.map((c) => c.school)).size > 1;
  const label = (c: (typeof classes)[number]) =>
    `${schools ? `${c.school} · ` : ""}${c.code}${c.name && c.name !== c.code ? ` · ${c.name}` : ""}`;
  const students = cls ? await roster(cls.id) : [];
  const editable = !actor.viewAs;
  const mayClose = await canSomewhere(actor, "users:disable");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("intro")} />
      {!cls && <p className="text-muted-foreground">{t("noClasses")}</p>}
      {classes.length > 1 && (
        <nav aria-label={t("classes")} className="flex flex-wrap gap-2">
          {classes.map((c) => (
            <Link
              key={c.id}
              href={`${basePath}?class=${c.id}`}
              aria-current={c.id === cls?.id ? "page" : undefined}
              className="inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
            >
              {label(c)}
            </Link>
          ))}
        </nav>
      )}
      {cls && (
        <Card data-roster-class={cls.code}>
          <CardHeader>
            <CardTitle>{label(cls)}</CardTitle>
            <CardDescription>{t("count", { n: students.length })}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ul className="flex flex-col gap-2">
              {students.map((s) => (
                <li
                  key={s.id}
                  data-roster-student={s.username}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="font-medium">{s.name}</span>
                    <span dir="ltr" className="text-sm text-muted-foreground">
                      {s.username}
                    </span>
                  </span>
                  {editable && (
                    <ConfirmForm
                      action={removeStudent}
                      question={t("askStudent", { name: s.name, code: cls.code })}
                    >
                      <input type="hidden" name="class_id" value={cls.id} />
                      <input type="hidden" name="student_id" value={s.id} />
                      <Button
                        type="submit"
                        variant="outline"
                        className="min-h-11"
                        data-remove-student
                      >
                        <UserMinus aria-hidden className="size-4" />
                        {t("removeStudent")}
                      </Button>
                    </ConfirmForm>
                  )}
                </li>
              ))}
            </ul>
            {editable && (
              <ConfirmForm
                action={removeClass}
                question={t("askClass", { code: cls.code, n: students.length })}
                className="flex flex-col items-start gap-3 rounded-md border border-destructive/40 p-4"
              >
                <input type="hidden" name="class_id" value={cls.id} />
                <p className="text-sm text-muted-foreground">{t("classHelp")}</p>
                {mayClose && (
                  <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                    <input type="checkbox" name="close" className="size-5" />
                    {t("closeAccounts")}
                  </label>
                )}
                <Button type="submit" variant="destructive" className="min-h-11" data-remove-class>
                  <Trash2 aria-hidden className="size-4" />
                  {t("removeClass")}
                </Button>
              </ConfirmForm>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
