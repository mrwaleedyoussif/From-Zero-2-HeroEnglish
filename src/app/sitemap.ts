import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { publicEnv } from "@/lib/env.public";

/** The one public page (sign in), in both languages, each pointing to its other-language twin. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return routing.locales.map((locale) => ({
    url: `${base}/${locale}`,
    changeFrequency: "weekly" as const,
    priority: 1,
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `${base}/${l}`])),
    },
  }));
}
