import { Hourglass, Rocket } from "lucide-react";
import { getTranslations } from "next-intl/server";

/**
 * After the placement test: the learner's current level, the level they will start studying at,
 * and whether their lessons are open yet (the Owner opens them).
 */
export async function YourLevel({
  current,
  start,
  waiting,
}: {
  current: string;
  start: string;
  waiting: boolean;
}) {
  const t = await getTranslations("FreeTest.approval");
  const Icon = waiting ? Hourglass : Rocket;
  const level = (value: string) => (
    <bdi dir="ltr" className="text-2xl font-extrabold text-[#fcd34d]">
      {value}
    </bdi>
  );
  return (
    <section
      className="z2h-auth z2h-rise flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
      data-tone="violet"
      data-your-level={start}
      data-waiting={waiting ? "yes" : "no"}
    >
      <div className="flex items-center gap-4">
        <span
          aria-hidden
          className="z2h-auth-icon flex size-14 shrink-0 items-center justify-center rounded-2xl"
        >
          <Icon className="size-7" />
        </span>
        <h2 className="text-xl font-extrabold">{t("title")}</h2>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-white/5 p-4" data-current-level={current}>
          <dt className="text-sm text-[var(--z-soft)]">{t("current")}</dt>
          <dd>{level(current)}</dd>
        </div>
        <div className="rounded-2xl bg-white/5 p-4" data-start-level={start}>
          <dt className="text-sm text-[var(--z-soft)]">{t("start")}</dt>
          <dd>{level(start)}</dd>
        </div>
      </dl>
      <p className="font-semibold" data-approval-note>
        {waiting ? t("waiting") : t("open")}
      </p>
    </section>
  );
}
