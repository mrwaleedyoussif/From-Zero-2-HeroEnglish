import { describe, expect, it } from "vitest";
import { menuLabel, mergeSections } from "./merge-sections";
import { ownerGate } from "./owner.config";
import { studentGate } from "./student.config";
import { teacherGate } from "./teacher.config";
import type { GateConfig } from "./types";

const section = (gate: GateConfig) => ({ gate, items: [...gate.nav] });
const hrefs = (gates: GateConfig[]) =>
  mergeSections(gates.map(section)).map((s) => s.items.map((i) => i.href));

describe("one menu from several gates", () => {
  it("drops the first gate's dashboard (it is the home page) and keeps the others'", () => {
    const [owner, teacher] = hrefs([ownerGate, teacherGate]);
    expect(owner).not.toContain("/owner");
    expect(owner).toContain("/owner/users");
    expect(teacher).toContain("/teacher");
  });

  it("shows messages and the calendar once", () => {
    const all = hrefs([ownerGate, teacherGate, studentGate]).flat();
    expect(all.filter((h) => h.endsWith("/messages"))).toEqual(["/owner/messages"]);
    expect(all.filter((h) => h.endsWith("/calendar"))).toEqual(["/owner/calendar"]);
  });

  it("loses no other page", () => {
    const gates = [teacherGate, studentGate];
    const all = hrefs(gates).flat();
    const expected = gates
      .flatMap((g) => g.nav.filter((i) => !("shared" in i && i.shared)).map((i) => i.href))
      .filter((h) => h !== "/teacher");
    expect(all.filter((h) => !/messages|calendar/.test(h)).sort()).toEqual([...expected].sort());
  });

  it("leaves out a gate with nothing in it", () => {
    expect(mergeSections([{ gate: teacherGate, items: [] }])).toEqual([]);
  });

  it("calls a further area's first page after the area, so no menu says Home twice", () => {
    const [dashboard, page] = teacherGate.nav;
    if (!dashboard || !page) throw new Error("the teacher menu is empty");
    expect(menuLabel(teacherGate, dashboard)).toBe("gate.teacher");
    expect(menuLabel(teacherGate, page)).toBe(page.key);
  });
});
