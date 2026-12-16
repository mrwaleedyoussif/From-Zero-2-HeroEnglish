import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { LEVELS } from "./levels";
import { allTasks, pickTask, rubricFor, taskPictures } from "./tasks";

const reply = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("@/lib/ai", () => ({ askAi: async () => reply.value, aiReady: () => true }));
const { markTask } = await import("./task-ai");

describe("placement tasks", () => {
  it("has 250 writing and 250 speaking tasks, each picture on disk", () => {
    const tasks = allTasks();
    expect(tasks.filter((t) => t.kind === "writing")).toHaveLength(250);
    expect(tasks.filter((t) => t.kind === "speaking")).toHaveLength(250);
    for (const t of tasks)
      for (const pic of taskPictures(t)) expect(existsSync(`public${pic}`)).toBe(true);
    for (const t of tasks.filter((x) => x.kind === "writing")) expect(t.prompt).not.toBe("");
    for (const t of tasks.filter((x) => x.kind === "speaking"))
      expect(t.asks.length + t.prompt.length).toBeGreaterThan(0);
  });

  it("gives every level and age group a task of each kind, the same one for the same sitting", () => {
    for (const kind of ["writing", "speaking"] as const)
      for (const [level, code] of LEVELS.entries())
        for (const age of ["Y", "T", "A"] as const) {
          const task = pickTask(allTasks(), kind, level, age, "sitting-1");
          expect(task?.kind).toBe(kind);
          expect(pickTask(allTasks(), kind, level, age, "sitting-1")).toBe(task);
          // Tasks exist for every level from A1 up for adults: those are always on level.
          if (age === "A" || code === "A1") expect(task?.level).toBe(code);
        }
  });

  it("falls back to the nearest level, lower first, then another age group", () => {
    const only = allTasks().filter(
      (t) => t.kind === "writing" && t.level === "B1" && t.age === "T",
    );
    expect(pickTask(only, "writing", LEVELS.indexOf("B1P"), "T", "x")?.level).toBe("B1");
    expect(pickTask(only, "writing", LEVELS.indexOf("B1"), "Y", "x")?.age).toBe("T");
    expect(pickTask([], "writing", 3, "A", "x")).toBeNull();
  });

  it("marks with the guide: scores kept 0–5, total, band, criteria in the guide's order", async () => {
    const task = allTasks().find((t) => t.kind === "writing" && t.level === "A2")!;
    const names = rubricFor("writing").criteria.map((c) => c.name);
    const say = { en: "ok", ar: "حسنًا" };
    reply.value = {
      criteria: [...names]
        .reverse()
        .map((name, i) => ({ name: name.toUpperCase(), score: [9, 4.4, 3, -1][i], ...say })),
      summary: say,
      fixes: Array.from({ length: 8 }, (_, i) => ({ wrong: `a${i}`, right: `b${i}` })),
      better: "Better text.",
    };
    const marks = await markTask(task, "My text.");
    expect(marks?.criteria.map((c) => c.name)).toEqual(names);
    expect(marks?.criteria.map((c) => c.score)).toEqual([0, 3, 4, 5]);
    expect(marks).toMatchObject({ total: 12, max: 20, band: 1, better: "Better text." });
    expect(marks?.fixes).toHaveLength(5);

    reply.value = { ...(reply.value as object), criteria: [] };
    expect(await markTask(task, "My text.")).toBeNull();
    reply.value = null;
    expect(await markTask(task, "My text.")).toBeNull();
  });

  it("uses the speaking guide's five criteria out of 25, without a rewrite", async () => {
    const task = allTasks().find((t) => t.kind === "speaking")!;
    const say = { en: "ok", ar: "حسنًا" };
    reply.value = {
      criteria: rubricFor("speaking").criteria.map((c) => ({ name: c.name, score: 5, ...say })),
      summary: say,
      fixes: [],
      better: "ignored",
    };
    const marks = await markTask(task, "hello my name is");
    expect(marks).toMatchObject({ total: 25, max: 25, band: 0 });
    expect(marks?.better).toBeUndefined();
  });
});
