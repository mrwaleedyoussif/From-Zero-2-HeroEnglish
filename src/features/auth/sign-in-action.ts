"use server";

import { type FormState, studentSignIn } from "./actions";
import { passwordSignIn } from "./password-actions";

/**
 * The one sign-in form: an email address goes with the password its owner chose; anything else
 * is a username. Each keeps its own checks and limits.
 */
export async function signIn(prev: FormState, form: FormData): Promise<FormState> {
  const who = String(form.get("who") ?? "").trim();
  if (who.includes("@")) {
    form.set("email", who);
    form.set("password", String(form.get("pin") ?? ""));
    return passwordSignIn(prev, form);
  }
  form.set("username", who);
  return studentSignIn(prev, form);
}
