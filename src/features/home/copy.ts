/** Every text on the home page, in one language. The page shows two: the reader's and the other. */
export const HOME_KEYS = [
  "brand",
  "tagline",
  "signIn",
  "signUp",
  "howSignIn",
  "student",
  "studentHint",
  "general",
  "learnerHint",
  "staff",
  "staffHint",
  "signUpTitle",
  "signUpHint",
  "signUpSchool",
  "signUpClosed",
  "schoolLine",
  "schoolLine2",
  "designedBy",
  "designer",
] as const;

export type HomeKey = (typeof HOME_KEYS)[number];
export type HomeCopy = Record<HomeKey, string>;

export interface HomeTexts {
  /** The reader's language. */
  main: { lang: "en" | "ar"; copy: HomeCopy };
  /** The other language, shown smaller beside it (bilingual labels). */
  other: { lang: "en" | "ar"; copy: HomeCopy };
}
