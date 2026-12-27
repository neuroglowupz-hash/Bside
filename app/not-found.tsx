import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-[#070707] px-5 py-16">
      <div className="w-full max-w-[430px] rounded-2xl border border-[#1F1F1F] bg-[#111111] px-7 py-12 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6E6E6E]">
          404 · side b empty
        </p>
        <h1 className="mt-4 font-serif text-[32px] leading-none font-normal text-[#F4F4F4]">
          Page not found
        </h1>
        <p className="mt-3 text-[14px] text-[#6E6E6E]">
          This handle hasn&apos;t been pressed yet.
        </p>
        <Link
          href="/#claim"
          className="mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#F4F4F4] px-5 text-[13.5px] font-medium text-[#070707] transition hover:bg-white"
        >
          <span>Claim your handle on bside.in</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </main>
  );
}
