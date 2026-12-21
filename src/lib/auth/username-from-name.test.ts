import { describe, expect, it } from "vitest";
import { usernameSchema } from "./student-identity";
import { nameBase, usernameFromName } from "./username-from-name";

describe("usernames from names", () => {
  it("uses the first name and the first letter of the last name", () => {
    expect(nameBase("Sara Khalid")).toBe("sara.k");
    expect(nameBase("  OMAR  ")).toBe("omar");
    expect(nameBase("José Núñez")).toBe("jose.n");
    expect(nameBase("Abdul Rahman Ali")).toBe("abdulrahman.a");
    expect(nameBase("Mohammed Al-Harbi")).toBe("mohammed.h");
  });

  it("never makes a username from Arabic letters", () => {
    expect(nameBase("سارة خالد")).toBeUndefined();
    expect(nameBase("سارة Sara Khalid")).toBe("sara.k");
    expect(usernameFromName("محمد علي", 0, () => "as24517")).toBe("as24517");
  });

  it("adds three digits once the plain name is taken", () => {
    expect(usernameFromName("Sara Khalid", 0, () => "x")).toBe("sara.k");
    for (let i = 1; i < 50; i++) {
      const u = usernameFromName("Sara Khalid", i, () => "x");
      expect(u).toMatch(/^sara\.k\d{3}$/);
      expect(usernameSchema.safeParse(u).success).toBe(true);
    }
  });
});
