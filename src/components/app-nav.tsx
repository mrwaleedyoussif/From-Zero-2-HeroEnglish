"use client";

import Image from "next/image";
import { ArrowLeft, CloudDownload, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { FullScreenButton } from "@/components/full-screen-button";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";

/** Drop anything the browser saved for the site, then load the newest version from the server. */
async function updateApp() {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(regs.map((r) => r.unregister()));
    const keys = (await globalThis.caches?.keys()) ?? [];
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch {
    // nothing saved, or the browser blocks it: reloading is still right
  }
  window.location.reload();
}

/**
 * The app's own buttons, on every page: home (the logo), back, refresh (fresh data for this
 * page), update (newest version of the app) and full screen. Useful where the browser's are hidden, as on
 * a phone's home-screen app.
 */
export function AppNav({
  home = "/",
  compact = false,
}: {
  home?: "/" | "/home";
  /** Signed-in pages: on a phone, "update" and "full screen" move into the account menu. */
  compact?: boolean;
}) {
  const t = useTranslations("Shell");
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();

  return (
    <nav aria-label={t("nav")} className="flex items-center gap-1 print:hidden">
      <Link
        href={home}
        aria-label={t("navHome")}
        title={t("navHome")}
        className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Image src="/brand/badge.png" alt="" width={40} height={40} className="size-10" />
      </Link>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("navBack")}
        title={t("navBack")}
        onClick={() => router.back()}
      >
        <ArrowLeft aria-hidden className="text-sky-300 rtl:rotate-180" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("navRefresh")}
        title={t("navRefresh")}
        onClick={() => startRefresh(() => router.refresh())}
      >
        <RefreshCw
          aria-hidden
          className={refreshing ? "animate-spin text-emerald-300" : "text-emerald-300"}
        />
      </Button>
      <span className={compact ? "hidden sm:contents" : "contents"}>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("navUpdate")}
          title={t("navUpdate")}
          onClick={() => void updateApp()}
        >
          <CloudDownload aria-hidden className="text-violet-300" />
        </Button>
        <FullScreenButton />
      </span>
    </nav>
  );
}

/** The same "update" as a labelled button, for the account menu on a phone. */
export function UpdateAppButton() {
  const t = useTranslations("Shell");
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="w-full"
      onClick={() => void updateApp()}
    >
      <CloudDownload aria-hidden className="text-violet-300" />
      {t("navUpdate")}
    </Button>
  );
}
