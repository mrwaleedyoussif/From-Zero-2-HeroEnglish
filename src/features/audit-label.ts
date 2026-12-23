import { getTranslations } from "next-intl/server";

const humanize = (s: string) => {
  const words = s.replace(/[._]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * A change in the audit log in plain words: "Visibility rule removed", "PIN reset". Row
 * changes are "<thing> <added|changed|removed>"; app events have their own wording. Anything
 * not yet worded falls back to its name with spaces, never the raw `table.action` code.
 */
export async function auditLabeler(): Promise<(table: string | null, action: string) => string> {
  const t = await getTranslations("AuditLabel");
  return (table, action) => {
    const event = `actions.${action.replace(/\./g, "_")}`;
    if (action.includes(".")) return t.has(event) ? t(event) : humanize(action);
    const thing = !table ? "" : t.has(`tables.${table}`) ? t(`tables.${table}`) : humanize(table);
    const verb = `verbs.${action}`;
    return t.has(verb) ? t(verb, { thing }) : `${thing} · ${humanize(action)}`;
  };
}
