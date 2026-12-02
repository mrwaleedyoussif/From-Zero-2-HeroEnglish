import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { canSomewhere } from "@/lib/auth/can";
import type { Actor } from "@/lib/auth/session";
import { driveHealth } from "@/lib/storage/health";

/**
 * Tells the people who look after the connections (the Owner) that Google has ended the Drive
 * connection: recordings, pictures and imports stop until it is made again.
 */
export async function DriveBanner({ actor }: { actor: Actor }) {
  if (!(await canSomewhere(actor, "integrations:manage"))) return null;
  if ((await driveHealth()) !== "refused") return null;
  const t = await getTranslations("Gates");
  return (
    <div
      role="alert"
      data-drive-down
      className="flex flex-wrap items-center justify-center gap-3 bg-destructive px-4 py-2 text-center text-sm font-semibold text-white print:hidden"
    >
      {t("driveDown")}
      <Link href="/owner/integrations" className="rounded-full bg-white px-3 py-1 text-slate-900">
        {t("driveFix")}
      </Link>
    </div>
  );
}
