import React, { Suspense } from "react";
import type { Metadata } from "next";
import { ProfileSkeleton } from "@/components/ProfileSkeleton";
import { EditorDashboard } from "@/components/EditorDashboard";

export const metadata: Metadata = {
  title: "Studio — bside.in",
  description: "Edit your Bside scrapbook, theme, pinned track, socials, and wall.",
};

export default function EditPage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <EditorDashboard />
    </Suspense>
  );
}
