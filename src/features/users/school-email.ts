/** Andalus International Schools' staff sign in with their school address only. */
export const ANDALUS_STAFF_DOMAIN = "as.edu.sa";

type School = { code: string; name_en: string };

/** Andalus International Schools, by the school's English name (as its logo is matched). */
function isAndalusInternational(school: School): boolean {
  const name = school.name_en.toLowerCase().replace(/[^a-z ]/g, "");
  return name.includes("andalus") && name.includes("international");
}

/** The email domain a school's staff must use, or null when any address will do. */
export function staffDomainFor(school: School | null | undefined): string | null {
  return school && isAndalusInternational(school) ? ANDALUS_STAFF_DOMAIN : null;
}

/** True when the address fits the school's rule (always true for schools without one). */
export function staffEmailFits(school: School | null | undefined, email: string | null): boolean {
  const domain = staffDomainFor(school);
  if (!domain) return true;
  return !!email && email.trim().toLowerCase().endsWith(`@${domain}`);
}
