"use client";

import { useEffect, useState, type FormEvent } from "react";
import { checkCode, confirmSignUp, google, insideApp, logIn, sendCode, signUp, type SignResult } from "@/lib/auth";
import { authSettings } from "@/lib/supabase";

export type AccountMode = "signup" | "login";
type Sent = "" | "signup" | "email_change" | "login";

/**
 * Email and password, on the sign-up page, the log-in page and in the editor.
 * With `demo`, nothing is sent.
 */
export function AccountForm({ mode, demo, onDone, onSwitch }: {
  mode: AccountMode;
  demo?: boolean;
  onDone: (email: string) => void;
  /** Shows the other form in place. Without it, the links open the other page. */
  onSwitch?: (mode: AccountMode) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<Sent>("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [withGoogle, setWithGoogle] = useState(false);
  const joining = mode === "signup";

  useEffect(() => {
    if (!insideApp()) authSettings().then((s) => setWithGoogle(s.google));
  }, []);
  useEffect(() => {
    setSent("");
    setMessage("");
  }, [mode]);

  const okEmail = () => /^\S+@\S+\.\S+$/.test(email.trim());

  async function run(work: () => Promise<SignResult>) {
    setBusy(true);
    setMessage("");
    try {
      const result = await work();
      if (result.status === "done") return onDone(email.trim());
      if (result.status === "code") setSent(result.kind);
      else setMessage(result.message);
    } catch {
      setMessage("That did not work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (busy) return;
    if (!okEmail()) return setMessage("Type your email address.");
    if (password.length < (joining ? 8 : 1)) return setMessage(joining ? "Pick a password of at least 8 characters." : "Type your password.");
    if (demo) return onDone(email.trim());
    run(() => (joining ? signUp(email.trim(), password) : logIn(email.trim(), password)));
  }

  /** For a forgotten password: a one-time code instead. */
  async function mailCode() {
    if (!okEmail()) return setMessage("Type your email address first.");
    if (demo) return onDone(email.trim());
    run(async () => {
      const problem = await sendCode("return", email.trim());
      return problem ? { status: "error", message: problem } : { status: "code", kind: "signup" };
    }).then(() => setSent((s) => (s ? "login" : s)));
  }

  function verify(e?: FormEvent) {
    e?.preventDefault();
    if (busy) return;
    if (code.length < 6) return setMessage("Type the whole code from the email.");
    run(async () => {
      if (sent === "login") {
        const problem = await checkCode("return", email.trim(), code);
        return problem ? { status: "error", message: problem } : { status: "done" };
      }
      return confirmSignUp(sent === "email_change" ? "email_change" : "signup", email.trim(), code, password);
    });
  }

  async function tapGoogle() {
    if (demo) return onDone("you@example.com");
    const problem = await google(joining ? "secure" : "return");
    if (problem) setMessage(problem);
  }

  if (sent) {
    return (
      <form className="account" onSubmit={verify}>
        <h2>Check your email</h2>
        <p className="hint">We sent a message to <strong>{email}</strong>. Type its code here, or tap its link.</p>
        <input className="box code" value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={8} placeholder="code" aria-label="Code from the email" onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
        <button type="submit" className="stamp-button" disabled={busy}>{busy ? "One moment" : "Confirm"}</button>
        <button type="button" className="quiet" onClick={() => { setSent(""); setCode(""); setMessage(""); }}>Back</button>
        <p className="form-note" role="status">{message}</p>
      </form>
    );
  }

  const other = joining ? "login" : "signup";
  const otherWords = joining ? "I already have an account" : "New here? Sign up";

  return (
    <form className="account" onSubmit={submit} noValidate>
      <h2>{joining ? "Sign up with email" : "Log in"}</h2>
      <p className="hint">{joining ? "Then you can edit your page from any phone." : "Open your page on this phone."}</p>
      <label className="field">Email
        <input className="box" type="email" name="email" value={email} autoComplete="email" autoCapitalize="none" spellCheck={false} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">Password
        <input className="box" type="password" name="password" value={password} autoComplete={joining ? "new-password" : "current-password"} placeholder={joining ? "8 characters or more" : ""} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <button type="submit" className="stamp-button" disabled={busy}>{busy ? "One moment" : joining ? "Sign up" : "Log in"}</button>
      <p className="form-note" role="status">{message}</p>
      {withGoogle && <button type="button" className="paper-button wide" onClick={tapGoogle}>Continue with Google</button>}
      {!joining && <button type="button" className="quiet" onClick={mailCode}>Forgot it? Email me a code</button>}
      {onSwitch
        ? <button type="button" className="quiet" onClick={() => onSwitch(other)}>{otherWords}</button>
        : <a className="quiet" href={`/${other}`}>{otherWords}</a>}
    </form>
  );
}
