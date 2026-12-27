import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { normalizeUsername, validateUsername } from "@/lib/validation";

interface UnclaimedProfileProps {
  username: string;
}

export function UnclaimedProfile({ username }: UnclaimedProfileProps) {
  const clean = normalizeUsername(username);
  const check = validateUsername(clean);

  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center bg-[#070707] px-5 py-16">
      <div className="w-full max-w-[430px] rounded-2xl border border-[#1F1F1F] bg-[#111111] px-7 py-12 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6E6E6E]">
          404 · side b empty
        </p>

        <h1 className="mt-4 font-serif text-[34px] leading-none font-normal tracking-[-0.015em] text-[#F4F4F4]">
          {clean ? `@${clean}` : "page not found"}
        </h1>

        <p className="mt-3 text-[14px] leading-relaxed text-[#A6A6A6]">
          {check.valid
            ? `@${check.normalized} is unclaimed.`
            : "This handle hasn't been pressed yet."}
        </p>

        <div className="mt-8 flex flex-col gap-2.5">
          {check.valid ? (
            <Link
              href={`/edit?claim=${encodeURIComponent(check.normalized)}`}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#F4F4F4] px-5 text-[13.5px] font-medium text-[#070707] transition hover:bg-white"
            >
              <span>Claim @{check.normalized}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link
              href="/#claim"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#F4F4F4] px-5 text-[13.5px] font-medium text-[#070707] transition hover:bg-white"
            >
              <span>Claim a handle on bside.in</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}

          <Link
            href="/kai"
            className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-[#1F1F1F] bg-transparent font-mono text-[11px] uppercase tracking-[0.06em] text-[#6E6E6E] transition hover:border-[#323232] hover:text-[#F4F4F4]"
          >
            preview @kai →
          </Link>
        </div>
      </div>

      <Link
        href="/"
        className="mt-8 font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E] transition hover:text-[#F4F4F4]"
      >
        bside.in
      </Link>
    </main>
  );
}
