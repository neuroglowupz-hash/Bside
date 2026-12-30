/**
 * Claiming and publishing need no login: publishing makes a quiet Supabase
 * anonymous account that lives in this browser. "Locking" the page adds Google or
 * an email to that same account, so the page and its notes stay with it.
 */
import { supabase } from "./supabase";

export interface Account {
  id: string;
  /** True once Google or an email is on the account. */
  secured: boolean;
  email: string;
}

export type SignInMode = "secure" | "return";

type User = { id: string; is_anonymous?: boolean; email?: string | null };

export const toAccount = (user: User): Account => ({ id: user.id, secured: !user.is_anonymous, email: user.email ?? "" });

/** The id that will own this page, making the quiet account on first use. */
export async function quietOwnerId(): Promise<string> {
  const auth = supabase().auth;
  const { data } = await auth.getSession();
  if (data.session) return data.session.user.id as string;
  const made = await auth.signInAnonymously();
  if (made.error || !made.data.user) {
    if (made.error?.status === 429) throw new Error("Too many new pages from this connection. Try again in an hour.");
    throw new Error("Publishing is not switched on yet. The site owner must allow anonymous sign-ins in Supabase.");
  }
  return made.data.user.id as string;
}

/** The email may have been confirmed somewhere else, so ask the server, not this browser's copy. */
export async function freshAccount(user: User): Promise<Account> {
  if (!user.is_anonymous) return toAccount(user);
  const auth = supabase().auth;
  const { data } = await auth.getUser();
  if (!data.user || data.user.is_anonymous) return toAccount(user);
  // The database reads this from the sign-in token, so renew it.
  await auth.refreshSession();
  return toAccount(data.user);
}

export const insideApp = () => /Instagram|FBAN|FBAV|Line\/|Snapchat|TikTok|musical_ly/i.test(navigator.userAgent);

type AuthError = { code?: string; status?: number; message?: string } | null | undefined;

export function authMessage(error: AuthError): string {
  const about = `${error?.code ?? ""} ${error?.message ?? ""}`;
  if (/identity_already_exists|email_exists|already.*(linked|registered|exists)/i.test(about)) {
    return "That email already has an account. Log in instead.";
  }
  if (/invalid_credentials|invalid login/i.test(about)) return "Wrong email or password.";
  if (/email_not_confirmed/i.test(about)) return "Confirm your email first. Tap the link we sent you.";
  if (/email_address_not_authorized|not authorized/i.test(about)) return "This site cannot send email to that address yet. Your page is still saved on this phone.";
  if (/weak_password|password should/i.test(about)) return "Pick a longer password, at least 8 characters.";
  if (/same_password/i.test(about)) return "That is already your password.";
  if (/email_address_invalid|unable to validate email|invalid format/i.test(about)) return "That email address does not look right.";
  if (/signup_disabled|email_provider_disabled|provider is not enabled/i.test(about)) return "Email sign-up is switched off for this site.";
  if (/otp_disabled|signups not allowed/i.test(about)) return "There is no account for that email.";
  if (/otp_expired|expired|invalid.*token/i.test(about)) return "That code or link has expired or was used. Send a new one.";
  if (/manual_linking/i.test(about)) return "Google is not switched on yet. Use email.";
  if (/over_email_send_rate_limit|email rate/i.test(about)) return "Too many emails were sent. Try again in an hour.";
  if (error?.status === 429 || /rate.?limit/i.test(about)) return "Too many tries just now. Wait a few minutes.";
  return "That did not work. Check your connection and try again.";
}

/** Google and email links come back to the page with the reason in the address. */
export function returnedProblem(): string {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, "") || window.location.search);
  const code = params.get("error_code") ?? params.get("error");
  return code ? authMessage({ code, message: params.get("error_description") ?? "" }) : "";
}

const back = () => `${window.location.origin}/edit`;

export async function google(mode: SignInMode) {
  const options = { provider: "google" as const, options: { redirectTo: back() } };
  const auth = supabase().auth;
  const { error } = mode === "secure" ? await auth.linkIdentity(options) : await auth.signInWithOAuth(options);
  return error ? authMessage(error) : "";
}

export async function sendCode(mode: SignInMode, email: string) {
  const auth = supabase().auth;
  const { error } =
    mode === "secure"
      ? await auth.updateUser({ email }, { emailRedirectTo: back() })
      : await auth.signInWithOtp({ email, options: { emailRedirectTo: back(), shouldCreateUser: false } });
  return error ? authMessage(error) : "";
}

export async function checkCode(mode: SignInMode, email: string, token: string) {
  const auth = supabase().auth;
  const { error } = await auth.verifyOtp({ email, token, type: mode === "secure" ? "email_change" : "email" });
  if (error) return authMessage(error);
  if (mode === "secure") await auth.refreshSession();
  return "";
}

/* ───────── Email and password ───────── */

/** "done": signed in. "code": an email was sent and must be confirmed first. */
export type SignResult =
  | { status: "done" }
  | { status: "code"; kind: "signup" | "email_change" }
  | { status: "error"; message: string };

const failed = (error: AuthError): SignResult => ({ status: "error", message: authMessage(error) });

export async function setPassword(password: string): Promise<SignResult> {
  const { error } = await supabase().auth.updateUser({ password });
  return error ? failed(error) : { status: "done" };
}

/**
 * Make an email account. If this phone already has a quiet account, the email is
 * added to it, so the page and its notes stay where they are.
 */
export async function signUp(email: string, password: string): Promise<SignResult> {
  const auth = supabase().auth;
  const options = { emailRedirectTo: back() };
  const { data: session } = await auth.getSession();
  const user = session.session?.user;
  if (user && !user.is_anonymous) return { status: "error", message: "You are already signed in." };
  if (user) {
    const { error } = await auth.updateUser({ email }, options);
    if (error) return failed(error);
    // With "Confirm email" off the account is real at once.
    await auth.refreshSession();
    const now = (await auth.getUser()).data.user;
    return now && !now.is_anonymous ? setPassword(password) : { status: "code", kind: "email_change" };
  }
  const { data, error } = await auth.signUp({ email, password, options });
  if (error) return failed(error);
  if (data.session) return { status: "done" };
  // Supabase hides that an address is taken by sending back a user with no identities.
  if (data.user && data.user.identities?.length === 0) return failed({ code: "email_exists" });
  return { status: "code", kind: "signup" };
}

export async function confirmSignUp(kind: "signup" | "email_change", email: string, token: string, password: string): Promise<SignResult> {
  const auth = supabase().auth;
  const { error } = await auth.verifyOtp({ email, token, type: kind });
  if (error) return failed(error);
  if (kind === "signup") return { status: "done" };
  await auth.refreshSession();
  return setPassword(password);
}

export async function logIn(email: string, password: string): Promise<SignResult> {
  const { error } = await supabase().auth.signInWithPassword({ email, password });
  return error ? failed(error) : { status: "done" };
}
