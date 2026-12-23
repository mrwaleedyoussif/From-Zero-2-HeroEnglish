import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a portal page loads, inside the portal (header and menu stay): the shape of a page header and a grid of cards. */
export function PageLoading() {
  const t = useTranslations("Shell");
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">{t("loading")}</span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-40 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
