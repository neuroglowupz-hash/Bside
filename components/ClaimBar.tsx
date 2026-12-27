"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { checkUsernameAvailability } from "@/lib/data";
import { normalizeUsername } from "@/lib/validation";

interface ClaimBarProps {
  initialValue?: string;
  id?: string;
}

type Status = "idle" | "checking" | "available" | "taken" | "invalid";

export function ClaimBar({ initialValue = "", id = "claim" }: ClaimBarProps) {
  const router = useRouter();
  const [raw, setRaw] = useState(initialValue);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string>("");

  const normalized = normalizeUsername(raw);

  useEffect(() => {
    if (!normalized) {
      setStatus("idle");
      setMessage("");
      return;
    }

    let cancelled = false;
    setStatus("checking");

    const timer = window.setTimeout(async () => {
      const result = await checkUsernameAvailability(normalized);
      if (cancelled) return;
      if (result.error) {
        setStatus("invalid");
        setMessage(result.error);
      } else if (result.available) {
        setStatus("available");
        setMessage(`available — bside.in/${result.normalized}`);
      } else {
        setStatus("taken");
        setMessage(`taken — @${result.normalized}`);
      }
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [normalized]);

  function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!normalized) {
      setStatus("invalid");
      setMessage("enter a handle first");
      return;
    }
    if (status === "taken") {
      router.push(`/${normalized}`);
      return;
    }
    if (status === "invalid") return;
    router.push(`/edit?claim=${encodeURIComponent(normalized)}`);
  }

  return (
    <div id={id} className="w-full">
      <form
        onSubmit={handleClaim}
        className="flex w-full items-center gap-1.5 rounded-xl border border-[#1F1F1F] bg-[#111111] p-1.5 pl-3.5 transition-colors focus-within:border-[#3A3A3A]"
      >
        <span className="shrink-0 font-mono text-[12.5px] text-[#6E6E6E] select-none">
          bside.in/
        </span>
        <input
          type="text"
          value={raw}
          onChange={(e) => setRaw(normalizeUsername(e.target.value))}
          maxLength={20}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="yourname"
          aria-label="Claim your bside username"
          className="min-w-0 flex-1 bg-transparent py-2 font-mono text-[12.5px] text-[#F4F4F4] placeholder:text-[#444444] focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-[#F4F4F4] px-4 text-[13px] font-medium text-[#070707] transition hover:bg-white active:scale-[0.98] cursor-pointer"
        >
          {status === "taken" ? "Visit" : "Claim"}
        </button>
      </form>

      <div className="mt-2 min-h-[18px] px-1 text-center">
        {status === "checking" && (
          <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#6E6E6E]">
            <Loader2 className="h-3 w-3 animate-spin" />
            checking
          </p>
        )}
        {status === "available" && (
          <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#9BC0A4]">
            <Check className="h-3 w-3" />
            {message}
          </p>
        )}
        {(status === "taken" || status === "invalid") && (
          <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#A6A6A6]">
            <X className="h-3 w-3" />
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
