import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env.public";

/** Search engines may list the front page; the portals and the app's own routes stay out. */
export default function robots(): MetadataRoute.Robots {
  const base = publicEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  // "/en/student$" and "/en/student/", so the old "/en/student-login" still leads to the front page.
  const portals = ["owner", "leadership", "coach", "teacher", "student", "home"];
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/auth/",
        ...["en", "ar"].flatMap((l) => [
          `/${l}/learner/`,
          ...portals.flatMap((p) => [`/${l}/${p}/`, `/${l}/${p}$`]),
        ]),
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
