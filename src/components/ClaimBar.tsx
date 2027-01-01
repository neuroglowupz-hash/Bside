"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { isUsernameFree } from "@/lib/data";
import { setItem } from "@/lib/device";
import { cleanUsername, usernameProblem } from "@/lib/username";

type Status = { kind: "idle" | "checking" | "free" | "no"; text: string; ideas?: string[] };

const HINT: Status = { kind: "idle", text: "3 to 20 letters, numbers, dots or underscores." };

/** A few close names to offer when the first choice has gone. */
const ideasFor = (name: string) =>
  [`${name}.b`, `its.${name}`, `${name}_`, `${name}.side`]
    .map(cleanUsername)
    .filter((n) => !usernameProblem(n));

/** `want` is what they came to make, so the editor can open straight on it. */
export function ClaimBar({ initial = "", onName, want, action = "Claim" }: { initial?: string; onName?: (name: string) => void; want?: "quiz"; action?: string }) {
  const field = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [name, setName] = useState(cleanUsername(initial));
  const [status, setStatus] = useState<Status>(HINT);

  useEffect(() => {
    onName?.(name);
    if (!name) return setStatus(HINT);
    const problem = usernameProblem(name);
    if (problem) return setStatus({ kind: "no", text: problem });
    setStatus({ kind: "checking", text: "Checking the name" });
    let stale = false;
    const id = window.setTimeout(async () => {
      try {
        const free = await isUsernameFree(name);
        if (stale) return;
        if (free) return setStatus({ kind: "free", text: `mybside.in/${name} is free` });
        const ideas: string[] = [];
        for (const idea of ideasFor(name)) if (ideas.length < 3 && (await isUsernameFree(idea))) ideas.push(idea);
        if (!stale) setStatus({ kind: "no", text: `mybside.in/${name} is taken. Try one of these:`, ideas });
      } catch {
        if (!stale) setStatus({ kind: "no", text: "Could not check that name. Try again." });
      }
    }, 350);
    return () => { stale = true; window.clearTimeout(id); };
  }, [name]);

  function claim(e: FormEvent) {
    e.preventDefault();
    if (status.kind !== "free") {
      // The button is always ready to press, so it says what is missing.
      if (!name) setStatus({ kind: "no", text: "Type a name first." });
      field.current?.focus();
      return;
    }
    setItem("bside:claim", name);
    if (want) setItem("bside:want", want);
    router.push(`/edit?claim=${encodeURIComponent(name)}`);
  }

  return (
    <form className="claim" onSubmit={claim}>
      <div className="claim-bar">
        <label className="claim-field">
          <span className="pass-host">mybside.in/</span>
          <input ref={field} value={name} placeholder="yourname" spellCheck={false} autoCapitalize="none" autoComplete="off" enterKeyHint="go" aria-label="Choose a username" onChange={(e) => setName(cleanUsername(e.target.value))} />
        </label>
        <button type="submit" className="px-button">{action}</button>
      </div>
      <p className={`claim-note ${status.kind}`} role="status">{status.text}</p>
      {!!status.ideas?.length && (
        <p className="ideas">
          {status.ideas.map((idea) => (
            <button key={idea} type="button" onClick={() => setName(idea)}>{idea}</button>
          ))}
        </p>
      )}
    </form>
  );
}
