"use client";

import { ChevronRight } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { finishUnit } from "../actions";

/**
 * For a unit with nothing to answer (listen and repeat): marks it finished and goes on to the
 * next one, which is closed until then.
 */
export function FinishUnit({
  unitId,
  nextHref,
  label,
  failed,
}: {
  unitId: string;
  nextHref: string;
  label: string;
  failed: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      data-finish-unit
      onClick={() =>
        start(async () => {
          const r = await finishUnit(unitId);
          if (!r.ok) return void toast.error(failed);
          router.push(nextHref);
        })
      }
      className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-base font-bold text-primary-foreground shadow-md disabled:opacity-60"
    >
      {label}
      <ChevronRight aria-hidden className="size-5 rtl:rotate-180" />
    </button>
  );
}
