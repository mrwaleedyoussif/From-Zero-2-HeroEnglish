import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listSchools } from "@/features/schools/queries";
import { CreateStudentCard, InviteStaffCard } from "@/features/users/components/add-people";
import { SchoolEmailFixCard } from "@/features/users/components/school-email-fix";
import { UserFiltersBar } from "@/features/users/components/user-filters";
import { emailBlocked } from "@/features/users/school-email-queries";
import { classesOf, listRoles, listUsers, schoolStructure } from "@/features/users/queries";
import { Link } from "@/i18n/navigation";
import { can } from "@/lib/auth/can";
import { requirePermission } from "@/lib/auth/guard";
import { platformTarget, schoolTarget } from "@/lib/auth/scope";
import { localName } from "@/lib/i18n-names";

export default async function UsersPage({
  params,
  searchParams,
}: PageProps<"/[locale]/owner/users">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "users:view", "page.owner.users");
  const t = await getTranslations("Users");
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);
  const id = (v: string | string[] | undefined) => {
    const s = str(v);
    return s && /^[0-9a-f-]{36}$/i.test(s) ? s : undefined;
  };
  const pick = <T extends string>(v: string | undefined, allowed: readonly T[]) =>
    allowed.includes(v as T) ? (v as T) : undefined;
  const school = id(sp.school);
  const filters = {
    school,
    kind: pick(str(sp.kind), ["staff", "student"] as const),
    role: id(sp.role),
    grade: school ? id(sp.grade) : undefined,
    klass: school ? id(sp.class) : undefined,
    status: pick(str(sp.status), ["active", "disabled"] as const),
    q: str(sp.q),
  };

  const [users, schools, roles, structure, toMove] = await Promise.all([
    listUsers(filters),
    listSchools(),
    listRoles(),
    school ? schoolStructure(school) : Promise.resolve(null),
    emailBlocked(),
  ]);
  const writable = !actor.viewAs;
  const target = school ? schoolTarget(school) : platformTarget;
  const canInvite = writable && (await can(actor, "users:invite", target));
  const canCreate = writable && !!structure?.school && (await can(actor, "users:create", target));

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("intro")}
        actions={
          <Button asChild variant="outline">
            <Link href="/owner/users/import">{t("import")}</Link>
          </Button>
        }
      />
      <SchoolEmailFixCard people={toMove} />
      <UserFiltersBar
        filters={filters}
        locale={locale}
        schools={schools}
        roles={roles}
        structure={structure}
        found={users.length}
      />

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("fullName")}</TableHead>
            <TableHead>{t("login")}</TableHead>
            <TableHead>{t("school")}</TableHead>
            <TableHead>{t("class")}</TableHead>
            <TableHead>{t("roles")}</TableHead>
            <TableHead>{t("status")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((u) => (
            <TableRow key={u.id}>
              <TableCell>
                <Link
                  href={`/owner/users/${u.id}`}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {u.full_name}
                </Link>
              </TableCell>
              <TableCell dir="ltr" className="text-start font-mono text-xs">
                {u.username ?? u.email}
              </TableCell>
              <TableCell dir="ltr" className="text-start">
                {u.schools?.code ?? "—"}
              </TableCell>
              <TableCell dir="ltr" className="text-start text-sm">
                {classesOf(u).join(", ") || "—"}
              </TableCell>
              <TableCell className="flex flex-wrap gap-1">
                {[
                  ...new Map(
                    u.user_roles.flatMap((r) => (r.roles ? [[r.roles.key, r.roles]] : [])),
                  ).values(),
                ].map((r) => (
                  <Badge key={r.key} variant="secondary">
                    {localName(r, locale)}
                  </Badge>
                ))}
              </TableCell>
              <TableCell>
                {u.status === "active" ? (
                  t("active")
                ) : (
                  <Badge variant="destructive">{t("disabled")}</Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
          {users.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="text-muted-foreground">
                {t("empty")}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {users.length === 300 && <p className="text-sm text-muted-foreground">{t("limited")}</p>}

      {!school && canInvite && <p className="text-sm text-muted-foreground">{t("pickSchool")}</p>}
      {canInvite && <InviteStaffCard structure={structure} roles={roles} platform={!school} />}
      {canCreate && structure && <CreateStudentCard structure={structure} />}
    </>
  );
}
