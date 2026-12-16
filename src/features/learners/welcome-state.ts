export interface WelcomeState {
  error?: string;
  /** Shown once after sign-up: the learner signs in with these from now on. */
  login?: { username: string; password: string };
  next?: "/placement" | "/learner/pending";
}
