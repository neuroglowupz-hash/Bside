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
  if (/identity_already_exists|email_exists|already.*(linked|registered)/i.test(about)) {
    return "That account already has a bside page. Use another Google account or email.";
  }
  if (/otp_disabled|signups not allowed/i.test(about)) return "No page is locked to that email.";
  if (/otp_expired|expired|invalid.*token/i.test(about)) return "That code or link has expired or was used. Send a new one.";
  if (/manual_linking/i.test(about)) return "Google locking is not switched on yet. Use email for now.";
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
