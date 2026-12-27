import React from "react";

export function ProfileSkeleton() {
  return (
    <main className="flex flex-1 flex-col items-center px-5 py-8 sm:py-12">
      <div className="w-full max-w-[430px] space-y-7">
        {/* Header skeleton */}
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 shrink-0 rounded-full skeleton-shimmer" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-36 rounded skeleton-shimmer" />
            <div className="h-3 w-48 rounded skeleton-shimmer" />
          </div>
        </div>

        {/* Polaroid skeleton */}
        <div className="mx-auto h-[338px] w-[82%] max-w-[298px] rounded-[2px] skeleton-shimmer" />

        {/* Track card skeleton */}
        <div className="h-[72px] w-full rounded-xl skeleton-shimmer" />

        {/* Wall skeleton */}
        <div className="space-y-2">
          <div className="h-16 w-full rounded-xl skeleton-shimmer" />
          <div className="h-24 w-full rounded-xl skeleton-shimmer" />
        </div>
      </div>
    </main>
  );
}
