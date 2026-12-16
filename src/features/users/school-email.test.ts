import { describe, expect, it } from "vitest";
import { staffDomainFor, staffEmailFits } from "./school-email";

const andalus = { code: "ASTAIF", name_en: "Andalus International Schools - Taif" };
const other = { code: "RIY01", name_en: "Riyadh Model School" };

describe("school email rule", () => {
  it("asks Andalus staff for an @as.edu.sa address", () => {
    expect(staffDomainFor(andalus)).toBe("as.edu.sa");
    expect(staffEmailFits(andalus, "T.Ali@AS.edu.sa")).toBe(true);
    expect(staffEmailFits(andalus, "t.ali@gmail.com")).toBe(false);
    expect(staffEmailFits(andalus, "t.ali@notas.edu.sa")).toBe(false);
    expect(staffEmailFits(andalus, null)).toBe(false);
  });

  it("leaves other schools and people without a school free", () => {
    expect(staffDomainFor(other)).toBeNull();
    expect(staffEmailFits(other, "t.ali@gmail.com")).toBe(true);
    expect(staffEmailFits(null, "owner@gmail.com")).toBe(true);
  });
});
