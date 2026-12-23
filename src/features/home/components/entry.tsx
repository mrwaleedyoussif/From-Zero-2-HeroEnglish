"use client";

import { type ReactNode, useState } from "react";
import type { HomeTexts } from "../copy";
import { Bi } from "./bi";

const linkClass =
  "min-h-11 rounded-full px-4 text-sm font-semibold text-[#fcd34d] underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-white";

/**
 * The site's one way in: everybody signs in with the same form, and what they are allowed to see
 * is decided after that. A small link opens the sign-up for new learners outside a school.
 */
export function Entry({
  texts,
  signIn,
  signUp,
  startOn = "signIn",
}: {
  texts: HomeTexts;
  signIn: ReactNode;
  /** The sign-up form, or why sign-up is closed. */
  signUp: ReactNode;
  startOn?: "signIn" | "signUp";
}) {
  const t = texts.main.copy;
  const [view, setView] = useState(startOn);
  const joining = view === "signUp";

  return (
    <section
      data-tone={joining ? "mint" : "violet"}
      data-entry={view}
      className="z2h-auth z2h-rise flex w-full max-w-md flex-col gap-5 rounded-3xl p-5 sm:p-6"
    >
      <div className="flex flex-col gap-2">
        <h2 className="text-xl font-extrabold">
          <Bi texts={texts} k={joining ? "signUpTitle" : "signIn"} />
        </h2>
        <p className="text-sm text-[var(--z-soft)]">{joining ? t.signUpHint : t.signInHint}</p>
      </div>
      {joining ? signUp : signIn}
      {joining && (
        <p className="text-sm text-[var(--z-soft)]" data-school-note>
          {t.signUpSchool}
        </p>
      )}
      <button
        type="button"
        data-entry-switch
        onClick={() => setView(joining ? "signIn" : "signUp")}
        className={linkClass}
      >
        {joining ? t.haveAccount : t.newLearner}
      </button>
    </section>
  );
}
