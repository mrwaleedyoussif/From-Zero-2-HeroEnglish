import "server-only";
import { serverEnv } from "@/lib/env";
import { getMailer } from "@/lib/mail";
import { checkDrive } from "@/lib/storage/health";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * The daily look at the Drive connection. When Google has ended it, everyone who holds the
 * owner role is emailed once a day until it is made again (the pages show a notice as well).
 * Nothing here may stop the rest of the tick: every failure is swallowed.
 */
export async function watchDrive(admin: Admin): Promise<"ok" | "warned" | "quiet"> {
  try {
    if ((await checkDrive()) !== "refused") return "ok";
    const { data: owners } = await admin
      .from("profiles")
      .select("email, locale, user_roles!inner(roles!inner(key))")
      .eq("user_roles.roles.key", "owner")
      .eq("status", "active")
      .not("email", "is", null)
      .limit(5);
    const mailer = await getMailer();
    const base = serverEnv().NEXT_PUBLIC_APP_URL;
    for (const o of owners ?? []) {
      if (!o.email) continue;
      const ar = o.locale === "ar";
      const link = `${base}/${ar ? "ar" : "en"}/owner/integrations`;
      const subject = ar
        ? "Google Drive غير متصل بالتطبيق"
        : "Google Drive is disconnected from the app";
      const text = ar
        ? `أنهت Google اتصال التطبيق بـ Drive، لذلك لا تعمل التسجيلات والصور والاستيراد. أعد الربط من هنا: ${link}`
        : `Google has ended the app's connection to Drive, so recordings, pictures and imports do not work. Reconnect it here: ${link}`;
      await mailer.send({
        to: o.email,
        subject,
        text,
        html: `<p dir="${ar ? "rtl" : "ltr"}">${text.replace(link, `<a href="${link}">${link}</a>`)}</p>`,
      });
    }
    return "warned";
  } catch {
    return "quiet";
  }
}
