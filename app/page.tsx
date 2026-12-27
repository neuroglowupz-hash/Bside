import React from "react";
import Link from "next/link";
import { ClaimBar } from "@/components/ClaimBar";
import { LandingDemo } from "@/components/LandingDemo";

export default function LandingPage() {
  return (
    <div className="min-h-dvh flex flex-col bg-[#070707]">
      {/* Minimalist Top Bar */}
      <header className="mx-auto flex w-full max-w-[430px] items-center justify-between px-5 pt-7">
        <Link
          href="/"
          className="text-[16px] font-semibold tracking-[-0.035em] text-[#F4F4F4] transition hover:text-white"
        >
          bside
        </Link>

        <Link
          href="/edit"
          className="rounded-lg border border-[#1F1F1F] bg-[#111111] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#A6A6A6] transition hover:border-[#323232] hover:text-[#F4F4F4]"
        >
          sign in
        </Link>
      </header>

      {/* Hero + Instant Claim Bar */}
      <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col px-5 pt-16 pb-20 sm:pt-20">
        <section className="text-center">
          <h1 className="text-[38px] leading-[1.03] font-medium tracking-[-0.035em] text-[#F4F4F4] sm:text-[44px]">
            Your personal{" "}
            <span className="font-serif italic font-normal tracking-[-0.01em] text-[44px] sm:text-[50px]">
              B-side.
            </span>
          </h1>
          <p className="mx-auto mt-3.5 max-w-[340px] text-[14.5px] leading-[1.55] text-[#6E6E6E]">
            A tactile black scrapbook for your photos, favorite track, and a
            live wall your friends can sign.
          </p>

          <div className="mt-8">
            <ClaimBar id="claim" />
          </div>
        </section>

        {/* Interactive Live Demo Card */}
        <section className="mt-14" aria-label="Interactive live demo profile">
          <div className="mb-3 flex items-center justify-between px-0.5">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              live artifact · drag polaroids
            </span>
            <Link
              href="/kai"
              className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#A6A6A6] transition hover:text-[#F4F4F4]"
            >
              /kai ↗
            </Link>
          </div>
          <LandingDemo />
        </section>

        {/* Quiet Footer */}
        <footer className="mt-16 border-t border-[#1A1A1A] pt-6 flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#6E6E6E]">
          <span>bside.in</span>
          <span>obsidian · darkroom · archive</span>
        </footer>
      </main>
    </div>
  );
}
