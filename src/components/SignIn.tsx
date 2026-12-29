"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Art } from "./Art";
import { envelope, waxSeal } from "@/lib/art";
import { checkCode, google, insideApp, sendCode, type SignInMode } from "@/lib/auth";

type Step = "choose" | "busy" | "sent";

/**
 * One tap with Google, or a code by email.
 * "secure" locks the page made here to you. "return" opens a page you locked before.
 * With `demo`, nothing is sent.
 */
export function SignIn({ mode, demo, onDone }: { mode: SignInMode; demo?: boolean; onDone: (email: string) => void }) {
  const [step, setStep] = useState<Step>("choose");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [again, setAgain] = useState(0);
  const [inApp, setInApp] = useState(false);

  useEffect(() => {
    setInApp(insideApp());
  }, []);

  useEffect(() => {
    if (!again) return;
    const id = window.setTimeout(() => setAgain((n) => n - 1), 1000);
    return () => window.clearTimeout(id);
  }, [again]);

  async function tapGoogle() {
    setMessage("");
    if (demo) return onDone("you@gmail.com");
    setStep("busy");
    const problem = await google(mode);
    if (problem) {
      setStep("choose");
      setMessage(problem);
    }
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMessage("Type your email address first.");
    setMessage("");
    setStep("busy");
    const problem = demo ? "" : await sendCode(mode, email);
    if (problem) {
      setStep("choose");
      return setMessage(problem);
    }
    setStep("sent");
    setAgain(45);
  }

  async function verify(e?: FormEvent) {
    e?.preventDefault();
    setMessage("");
    if (code.length < 6) return setMessage("Type the whole code from the email.");
    if (demo) return onDone(email);
    setStep("busy");
    const problem = await checkCode(mode, email, code);
    if (problem) {
      setStep("sent");
      return setMessage(problem);
    }
    onDone(email);
  }

  return (
    <div className="signin">
      <div className="signin-paper cut">
        {step === "busy" ? (
          <p className="loading" role="status">One moment</p>
        ) : step === "sent" ? (
          <>
            <Art svg={envelope()} className="signin-envelope" />
            <h2>Type the code</h2>
            <p>We emailed <strong>{email}</strong>. Type the code here, or tap the link in the email.</p>
            {demo && <p className="hint">Demo: any six digits work.</p>}
            <form onSubmit={verify}>
              <input className="line-input code" value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={8} placeholder="code from the email" aria-label="Code from the email" onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
              <button type="button" className="stamp-button" onClick={() => verify()}>{mode === "secure" ? "Lock my page" : "Open my page"}</button>
            </form>
            <p className="signin-links">
              <button type="button" className="quiet" disabled={again > 0} onClick={() => send()}>{again > 0 ? `Send again in ${again}s` : "Send again"}</button>
              <button type="button" className="quiet" onClick={() => { setStep("choose"); setCode(""); setMessage(""); }}>Use another email</button>
            </p>
          </>
        ) : (
          <>
            {mode === "secure" && <Art svg={waxSeal()} className="signin-seal" />}
            <h2>{mode === "secure" ? "Lock this page to you" : "Open your page"}</h2>
            <p>
              {mode === "secure"
                ? "Edit it from any phone. Until you do, it lives only in this browser, and an idle name is freed after 30 days."
                : "Use the Google account or email you locked it with."}
            </p>
            {inApp
              ? <p className="warn">Google is blocked inside this app&rsquo;s browser. Use the emailed code here.</p>
              : <button type="button" className="paper-button wide" onClick={tapGoogle}>Continue with Google</button>}
            {!inApp && <p className="or">or by email</p>}
            <form onSubmit={send}>
              <input className="line-input" type="email" value={email} autoComplete="email" placeholder="your email" aria-label="Email address" onChange={(e) => setEmail(e.target.value)} />
              <button type="button" className="stamp-button" onClick={() => send()}>Email me a code</button>
            </form>
          </>
        )}
        <p className="form-note" role="status">{message}</p>
      </div>
    </div>
  );
}
