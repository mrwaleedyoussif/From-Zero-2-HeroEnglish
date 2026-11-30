"use client";

import type { ReactNode } from "react";

/**
 * The users filters: a choice in any list applies at once (no button needed). Changing the
 * school clears its grade and class, which belong to the old school.
 */
export function FilterForm({ children }: { children: ReactNode }) {
  return (
    <form
      method="get"
      className="contents"
      data-user-filters
      onChange={(e) => {
        const field = e.target as unknown as HTMLSelectElement;
        if (field.tagName !== "SELECT") return;
        const form = field.form;
        if (!form) return;
        if (field.name === "school")
          for (const name of ["grade", "class"]) {
            const other = form.elements.namedItem(name) as HTMLSelectElement | null;
            if (other) other.value = "";
          }
        form.requestSubmit();
      }}
    >
      {children}
    </form>
  );
}
