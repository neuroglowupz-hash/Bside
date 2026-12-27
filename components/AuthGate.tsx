"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2, Mail } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface AuthGateProps {
  mode: "supabase" | "demo";
  claimedUsername?: string;
  onDemoEnter: () => void;
}

export function AuthGate({ mode, claimedUsername, onDemoEnter }: AuthGateProps) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleLogin() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setError(null);
    setLoading(true);
    const next = claimedUsername
      ? `/edit?claim=${encodeURIComponent(claimedUsername)}`
      : "/edit";
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (oauthErr) {
      setError(oauthErr.message);
      setLoading(false);
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    if (!email.trim()) {
      setError("enter your email address");
      return;
    }
    setError(null);
    setLoading(true);
    const next = claimedUsername
      ? `/edit?claim=${encodeURIComponent(claimedUsername)}`
      : "/edit";
    const { error: magicErr } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setLoading(false);
    if (magicErr) {
      setError(magicErr.message);
    } else {
      setSent(true);
    }
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-14">
      <div className="w-full max-w-[400px] rounded-[24px] border border-[#222222] bg-[#111111] p-7">
        <Link
          href="/"
          className="font-sans text-[15px] font-semibold tracking-[-0.03em] text-[#F5F5F5]"
        >
          bside
        </Link>

        <h1 className="mt-6 text-[22px] font-medium tracking-[-0.025em] text-[#F5F5F5]">
          {claimedUsername
            ? `Claim @${claimedUsername}`
            : "Sign in to your B-side"}
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#737373]">
          {claimedUsername
            ? `Save your scrapbook, pinned track, and wall at bside.in/${claimedUsername}.`
            : "Edit your Polaroids, pin a track, and moderate your wall."}
        </p>

        {mode === "supabase" ? (
          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FFFFFF] text-[13px] font-medium text-[#080808] transition hover:bg-[#E5E5E5] disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span>Continue with Google</span>
              )}
            </button>

            <div className="flex items-center gap-3 py-1">
              <div className="h-px flex-1 bg-[#222222]" />
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#555555]">
                or
              </span>
              <div className="h-px flex-1 bg-[#222222]" />
            </div>

            {sent ? (
              <div className="rounded-xl border border-[#2a2a2a] bg-[#0a0a0a] p-4 text-center">
                <Check className="mx-auto h-4 w-4 text-[#A3C4AC]" />
                <p className="mt-2 text-[13px] text-[#F5F5F5]">
                  Check your inbox
                </p>
                <p className="mt-1 font-mono text-[10.5px] text-[#737373]">
                  magic link sent to {email}
                </p>
              </div>
            ) : (
              <form onSubmit={handleMagicLink} className="space-y-2.5">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  aria-label="Email address"
                  className="h-11 w-full rounded-xl border border-[#222222] bg-[#0a0a0a] px-3.5 text-[13px] text-[#F5F5F5] placeholder:text-[#555555] focus:border-[#404040] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#2a2a2a] bg-[#161616] text-[13px] font-medium text-[#F5F5F5] transition hover:border-[#404040] hover:bg-[#1e1e1e] disabled:opacity-60 cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Send Magic Link</span>
                </button>
              </form>
            )}

            {error && (
              <p className="font-mono text-[11px] text-[#A3A3A3]">{error}</p>
            )}
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={onDemoEnter}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FFFFFF] text-[13px] font-medium text-[#080808] transition hover:bg-[#E5E5E5] cursor-pointer"
            >
              <span>
                {claimedUsername
                  ? `Open studio as @${claimedUsername}`
                  : "Enter Local Studio"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="rounded-xl border border-[#222222] bg-[#0a0a0a] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A3A3A3]">
                local preview mode
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-[#737373]">
                Changes persist in your browser right now. Add{" "}
                <code className="font-mono text-[#A3A3A3]">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                and run{" "}
                <code className="font-mono text-[#A3A3A3]">
                  supabase/schema.sql
                </code>{" "}
                to enable live Google &amp; Magic Link auth.
              </p>
            </div>
          </div>
        )}
      </div>

      <Link
        href="/"
        className="mt-6 font-mono text-[11px] text-[#737373] transition hover:text-[#F5F5F5]"
      >
        ← back to bside.in
      </Link>
    </main>
  );
}
