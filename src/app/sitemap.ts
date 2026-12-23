import type { MetadataRoute } from "next";
import { AUDIENCES } from "@/features/departments/catalog";
import { routing } from "@/i18n/routing";
import { publicEnv } from "@/lib/env.public";

/** The public pages, in both languages, each pointing to its other-language twin. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const paths = [
    "",
    "/placement",
    "/student-login",
    "/learner",
    ...AUDIENCES.map((a) => `/departments/${a}`),
  ];
  return paths.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: `${base}/${locale}${path}`,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.7,
      alternates: {
        languages: Object.fromEntries(routing.locales.map((l) => [l, `${base}/${l}${path}`])),
      },
    })),
  );
}
