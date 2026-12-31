"use client";

import { useEffect, useState } from "react";
import { AccountForm, type AccountMode } from "./AccountForm";
import { PixelIcon } from "./PixelIcon";
import { setPassword } from "@/lib/auth";
import { isLive, supabase } from "@/lib/supabase";

type Who = { email: string; quiet: boolean; page: string } | null | undefined;

/** The sign-up page and the log-in page. */
export function AccountScreen({ mode }: { mode: AccountMode }) {
  const [who, setWho] = useState<Who>(isLive ? undefined : null);

  useEffect(() => {
    if (!isLive) return;
    (async () => {
      const { data } = await supabase().auth.getSession();
      const user = data.session?.user;
      if (!user) return setWho(null);
      const { data: page } = await supabase().from("profiles").select("username").eq("id", user.id).maybeSingle();
      setWho({ email: user.email ?? "", quiet: !!user.is_anonymous, page: (page as { username?: string } | null)?.username ?? "" });
    })().catch(() => setWho(null));
  }, []);

  return (
    <main className="account-screen">
      <div className="account-art">
        <a className="brand" href="/"><PixelIcon name="logo" />bside</a>
        <p>Your photos, your song and a wall for friends.</p>
      </div>
      <div className="account-card">
        {who === undefined ? <p className="loading" role="status">One moment</p>
          : who && !who.quiet ? <SignedIn email={who.email} />
          : (
            <>
              {mode === "login" && who?.page && (
                <p className="warn">This phone has mybside.in/{who.page}, which has no account yet. Logging in to another account leaves it behind. <a href="/signup">Sign up to keep it.</a></p>
              )}
              <AccountForm mode={mode} demo={!isLive} onDone={() => window.location.assign("/edit")} />
            </>
          )}
      </div>
    </main>
  );
}

/** Already in: go to the page, choose a new password, or sign out. */
function SignedIn({ email }: { email: string }) {
  const [next, setNext] = useState("");
  const [message, setMessage] = useState("");

  return (
    <div className="account">
      <h2>You are signed in</h2>
      <p className="hint">{email}</p>
      <a className="stamp-button" href="/edit">Edit my page</a>
      <label className="field">New password
        <input className="box" type="password" value={next} autoComplete="new-password" placeholder="8 characters or more" onChange={(e) => setNext(e.target.value)} />
      </label>
      <button type="button" className="paper-button" onClick={async () => {
        if (next.length < 8) return setMessage("Pick a password of at least 8 characters.");
        const result = await setPassword(next);
        setMessage(result.status === "error" ? result.message : "Password saved.");
        if (result.status === "done") setNext("");
      }}>Save password</button>
      <button type="button" className="quiet" onClick={async () => { await supabase().auth.signOut(); window.location.assign("/"); }}>Sign out</button>
      <p className="form-note" role="status">{message}</p>
    </div>
  );
}
