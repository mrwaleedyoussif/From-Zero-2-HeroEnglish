import { BookOpen, Compass, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isStarter } from "@/features/learning/starter";
import { Link } from "@/i18n/navigation";
import type { WidgetProps } from ".";

/** A new learner's home: three steps in one card, in place of the empty ones (see gate config). */
export async function StudentStartHereWidget({ actor }: WidgetProps) {
  if (!(await isStarter(actor))) return null;
  const t = await getTranslations("StartHere");
  const steps = [
    { icon: Compass, title: t("step1"), hint: t("step1Hint") },
    { icon: BookOpen, title: t("step2"), hint: t("step2Hint") },
    { icon: Sparkles, title: t("step3"), hint: t("step3Hint") },
  ];
  return (
    <Card data-widget="widget.student.startHere" className="md:col-span-2 xl:col-span-3">
      <CardHeader>
        <CardTitle className="text-lg">{t("title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ol className="grid gap-3 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, hint }, i) => (
            <li key={title} className="flex items-start gap-3 rounded-2xl bg-muted/60 p-3">
              <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
              >
                <Icon className="size-5" />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="font-semibold">
                  {i + 1}. {title}
                </span>
                <span className="text-sm text-muted-foreground">{hint}</span>
              </span>
            </li>
          ))}
        </ol>
        <Button asChild className="self-start">
          <Link href="/student/lessons">{t("go")}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
