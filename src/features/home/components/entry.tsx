"use client";

import { BookOpenCheck, GraduationCap, Users } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { HomeKey, HomeTexts } from "../copy";
import { remember, useStored } from "../storage";
import { Bi } from "./bi";

export type Door = "student" | "learner" | "staff";
const DOORS: { key: Door; tone: "violet" | "mint" | "sky"; icon: ReactNode; hint: HomeKey }[] = [
  {
    key: "student",
    tone: "violet",
    icon: <GraduationCap className="size-6" />,
    hint: "studentHint",
  },
  { key: "learner", tone: "mint", icon: <BookOpenCheck className="size-6" />, hint: "learnerHint" },
  { key: "staff", tone: "sky", icon: <Users className="size-6" />, hint: "staffHint" },
];
const LABEL: Record<Door, HomeKey> = { student: "student", learner: "general", staff: "staff" };
const LAST_DOOR = "z2h-door";
const isDoor = (v: string | null): v is Door => v === "student" || v === "learner" || v === "staff";

/**
 * The home page's only job: sign in (school student, learner by email, or teacher and staff)
 * or sign up (learners outside a school). After that the app takes each person to their own
 * pages: the placement test first for a learner without a level, else their interface.
 */
export function Entry({
  texts,
  forms,
  startOn = "signIn",
}: {
  texts: HomeTexts;
  /** The sign-in form for each door, and the sign-up form (or why sign-up is closed). */
  forms: Record<Door | "signUp", ReactNode>;
  startOn?: "signIn" | "signUp";
}) {
  const t = texts.main.copy;
  const [tab, setTab] = useState(startOn);
  const stored = useStored("local", LAST_DOOR);
  const [picked, setPicked] = useState<Door | null>(null);
  const door: Door = picked ?? (isDoor(stored) ? stored : "student");
  const pick = (d: Door) => {
    remember("local", LAST_DOOR, d);
    setPicked(d);
  };
  const tone = tab === "signUp" ? "mint" : DOORS.find((d) => d.key === door)?.tone;
  const tabClass = (on: boolean) =>
    `min-h-12 flex-1 rounded-full px-4 font-bold outline-none focus-visible:ring-2 focus-visible:ring-white ${
      on ? "bg-[#fcd34d] text-[#0e223d]" : "text-white hover:bg-white/10"
    }`;

  return (
    <section
      data-tone={tone}
      data-entry={tab}
      className="z2h-auth z2h-rise flex w-full max-w-md flex-col gap-5 rounded-3xl p-5 sm:p-6"
    >
      <div role="tablist" className="flex gap-1 rounded-full bg-black/25 p-1">
        {(["signIn", "signUp"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={tabClass(tab === k)}
            data-entry-tab={k}
          >
            {t[k]}
          </button>
        ))}
      </div>

      {tab === "signIn" ? (
        <div role="tabpanel" className="flex flex-col gap-5">
          <h2 className="text-xl font-extrabold">
            <Bi texts={texts} k="howSignIn" />
          </h2>
          <div className="grid gap-2" role="radiogroup" aria-label={t.howSignIn}>
            {DOORS.map((d) => (
              <button
                key={d.key}
                type="button"
                role="radio"
                aria-checked={door === d.key}
                onClick={() => pick(d.key)}
                data-door={d.key}
                data-tone={d.tone}
                className={`z2h-card flex min-h-14 items-center gap-3 rounded-2xl px-4 py-2 text-start outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  door === d.key ? "ring-2 ring-[#fcd34d]" : "opacity-80 hover:opacity-100"
                }`}
              >
                <span aria-hidden className="shrink-0">
                  {d.icon}
                </span>
                <span className="flex flex-col">
                  <span className="font-bold">{t[LABEL[d.key]]}</span>
                  <span className="text-xs opacity-90">{t[d.hint]}</span>
                </span>
              </button>
            ))}
          </div>
          <div key={door} data-door-form={door}>
            {forms[door]}
          </div>
        </div>
      ) : (
        <div role="tabpanel" className="flex flex-col gap-4">
          <h2 className="text-xl font-extrabold">
            <Bi texts={texts} k="signUpTitle" />
          </h2>
          <p className="text-sm text-[var(--z-soft)]">{t.signUpHint}</p>
          {forms.signUp}
          <p className="text-sm text-[var(--z-soft)]" data-school-note>
            {t.signUpSchool}
          </p>
        </div>
      )}
    </section>
  );
}
