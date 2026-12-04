"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { startAdaptive } from "../adaptive-actions";

/** Starts an adaptive test; the page then shows its first question. */
export function StartAdaptive({
  subject,
  grade,
  again = false,
}: {
  subject: string;
  grade: number;
  again?: boolean;
}) {
  const t = useTranslations("Map");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      size="lg"
      disabled={pending}
      data-start-adaptive
      onClick={() =>
        start(async () => {
          const r = await startAdaptive(subject, grade);
          if (!r.ok) return void toast.error(t("adaptive.notSaved"));
          router.refresh();
        })
      }
    >
      {again ? t("adaptive.again") : t("adaptive.start")}
    </Button>
  );
}
