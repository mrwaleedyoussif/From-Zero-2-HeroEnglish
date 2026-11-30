import { getTranslations } from "next-intl/server";
import { FormRow, SelectField, TextField } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { localName } from "@/lib/i18n-names";
import type { UserFilters } from "../list-users";
import type { SchoolStructure } from "../queries";
import { FilterForm } from "./filter-form";

type Named = { id: string; name_en: string; name_ar: string };

/**
 * Filters for the users list: school, then its grade and class (they appear once a school is
 * chosen), type, role, status and a search. Lists apply as soon as they change.
 */
export async function UserFiltersBar({
  filters,
  locale,
  schools,
  roles,
  structure,
  found,
}: {
  filters: UserFilters;
  locale: string;
  schools: (Named & { code: string })[];
  roles: (Named & { key: string })[];
  structure: SchoolStructure | null;
  found: number;
}) {
  const t = await getTranslations("Users");
  const any = Object.values(filters).some(Boolean);
  const grades = structure?.grades ?? [];
  const classes = (structure?.classes ?? []).filter(
    (c) => !filters.grade || c.grade_id === filters.grade,
  );
  return (
    // Keyed by the filters: moving to another set of filters (e.g. "Clear filters") rebuilds the
    // lists, so they always show the choices in the address rather than the last ones picked.
    <FilterForm key={JSON.stringify(filters)}>
      <FormRow>
        <SelectField
          idPrefix="filter"
          label={t("school")}
          name="school"
          defaultValue={filters.school ?? ""}
          placeholder={t("allSchools")}
          options={schools.map((s) => ({
            value: s.id,
            label: `${s.code} · ${localName(s, locale)}`,
          }))}
        />
        {structure && (
          <>
            <SelectField
              idPrefix="filter"
              label={t("grade")}
              name="grade"
              defaultValue={filters.grade ?? ""}
              placeholder={t("allGrades")}
              options={grades.map((g) => ({ value: g.id, label: localName(g, locale) }))}
            />
            <SelectField
              idPrefix="filter"
              label={t("class")}
              name="class"
              defaultValue={filters.klass ?? ""}
              placeholder={t("allClasses")}
              options={classes.map((c) => ({ value: c.id, label: c.code }))}
            />
          </>
        )}
        <SelectField
          idPrefix="filter"
          label={t("kind")}
          name="kind"
          defaultValue={filters.kind ?? ""}
          placeholder={t("everyone")}
          options={[
            { value: "staff", label: t("staff") },
            { value: "student", label: t("students") },
          ]}
        />
        <SelectField
          idPrefix="filter"
          label={t("role")}
          name="role"
          defaultValue={filters.role ?? ""}
          placeholder={t("allRoles")}
          options={roles.map((r) => ({ value: r.id, label: localName(r, locale) }))}
        />
        <SelectField
          idPrefix="filter"
          label={t("status")}
          name="status"
          defaultValue={filters.status ?? ""}
          placeholder={t("anyStatus")}
          options={[
            { value: "active", label: t("active") },
            { value: "disabled", label: t("disabled") },
          ]}
        />
        <TextField
          idPrefix="filter"
          label={t("search")}
          name="q"
          defaultValue={filters.q}
          type="search"
        />
        <Button type="submit" variant="secondary">
          {t("filter")}
        </Button>
        {any && (
          <Button asChild variant="ghost">
            <Link href="/owner/users">{t("clearFilters")}</Link>
          </Button>
        )}
      </FormRow>
      <p className="text-sm text-muted-foreground" data-users-found={found}>
        {t("found", { n: found })}
        {!structure && ` ${t("gradeHint")}`}
      </p>
    </FilterForm>
  );
}
