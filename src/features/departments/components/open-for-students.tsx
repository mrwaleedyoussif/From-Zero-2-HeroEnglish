import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { departmentHref } from "../catalog";
import { setForUsers } from "../open-actions";
import { allDepartments } from "../states";

const box =
  "flex min-h-11 items-center gap-2.5 rounded-xl border border-border bg-background px-3 py-2";
const field = "min-h-11 rounded-xl border border-input bg-background px-3";

/**
 * Owner → Departments: open, close or hide a department for particular people (any account,
 * learner or staff). Find them by name, tick them and the departments, choose in one go.
 * Below, who has their own choices. Read with the Owner's own rights.
 */
export async function OpenForStudents({ query }: { query?: string }) {
  const t = await getTranslations("OpenFor");
  const td = await getTranslations("Departments");
  const tk = await getTranslations("UserDetail");
  const q = (query ?? "")
    .trim()
    .replace(/[%,()]/g, "")
    .slice(0, 60);
  const db = await createClient();
  const [{ data: found }, { data: opened }] = await Promise.all([
    q.length >= 2
      ? db
          .from("profiles")
          .select("id, full_name, username, kind, schools(name_en)")
          .or(`full_name.ilike.%${q}%,username.ilike.%${q}%`)
          .order("full_name")
          .limit(30)
      : { data: [] },
    db
      .from("student_departments")
      .select(
        "student_id, department, state, profiles!student_departments_student_id_fkey(full_name)",
      )
      .order("created_at", { ascending: false })
      .limit(300),
  ]);
  const departments = allDepartments().filter((d) => departmentHref(d));
  const has = new Map<string, { name: string; keys: string[] }>();
  for (const r of opened ?? []) {
    const row = has.get(r.student_id) ?? { name: r.profiles?.full_name ?? "", keys: [] };
    row.keys.push(`${td(`names.${r.department}`)}: ${t(`states.${r.state}`)}`);
    has.set(r.student_id, row);
  }

  return (
    <section
      id="open-for"
      data-open-for={has.size}
      className="flex scroll-mt-24 flex-col gap-4 rounded-2xl border border-border bg-card p-4"
    >
      <h2 className="text-lg font-bold">{t("title")}</h2>
      <p className="text-sm text-muted-foreground">{t("help")}</p>
      <form method="get" action="#open-for" className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-semibold">
          {t("find")}
          <input
            type="search"
            name="q"
            defaultValue={q}
            dir="auto"
            minLength={2}
            className={field}
          />
        </label>
        <Button type="submit" variant="outline" data-open-find>
          {t("search")}
        </Button>
      </form>
      {q.length >= 2 && (found ?? []).length === 0 && (
        <p className="text-sm text-muted-foreground">{t("nobody", { query: q })}</p>
      )}
      {(found ?? []).length > 0 && (
        <ActionForm action={setForUsers} resetOnSuccess={false} className="flex flex-col gap-3">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">{t("students")}</legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(found ?? []).map((s) => (
                <label key={s.id} className={box}>
                  <input
                    type="checkbox"
                    name="user"
                    value={s.id}
                    className="size-5"
                    defaultChecked={(found ?? []).length === 1}
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold">{s.full_name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {[s.username, tk(s.kind), s.schools?.name_en].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">{t("departments")}</legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {departments.map((d) => (
                <label key={d.key} className={box}>
                  <input type="checkbox" name="department" value={d.key} className="size-5" />
                  {td(`names.${d.key}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            {(["open", "soon", "hidden", "normal"] as const).map((mode) => (
              <Button
                key={mode}
                type="submit"
                name="mode"
                value={mode}
                variant={mode === "open" ? "default" : "outline"}
                data-set-mode={mode}
              >
                {t(`do.${mode}`)}
              </Button>
            ))}
          </div>
        </ActionForm>
      )}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t("now")}</h3>
        {has.size === 0 && <p className="text-sm text-muted-foreground">{t("nobodyYet")}</p>}
        <ul className="flex flex-col gap-1.5">
          {[...has].map(([id, row]) => (
            <li
              key={id}
              data-opened-student={id}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm"
            >
              <Link
                href={`/owner/users/${id}#user-departments`}
                className="font-semibold underline"
              >
                {row.name}
              </Link>
              <span>{row.keys.join(" · ")}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
