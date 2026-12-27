"use client";

import React, { useEffect, useState } from "react";
import { fetchFullProfileClient } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { FullProfile } from "@/lib/types";
import { ProfileSkeleton } from "./ProfileSkeleton";
import { ProfileView } from "./ProfileView";
import { UnclaimedProfile } from "./UnclaimedProfile";

interface PublicProfileClientProps {
  username: string;
  initialData: FullProfile | null;
}

export function PublicProfileClient({
  username,
  initialData,
}: PublicProfileClientProps) {
  const [data, setData] = useState<FullProfile | null>(initialData);
  const [checkedLocal, setCheckedLocal] = useState(
    Boolean(initialData) || isSupabaseConfigured()
  );

  useEffect(() => {
    let active = true;
    fetchFullProfileClient(username).then((loaded) => {
      if (!active) return;
      if (loaded) {
        setData(loaded);
      }
      setCheckedLocal(true);
    });
    return () => {
      active = false;
    };
  }, [username]);

  if (!checkedLocal) {
    return <ProfileSkeleton />;
  }

  if (!data) {
    return <UnclaimedProfile username={username} />;
  }

  return (
    <main
      data-theme={data.profile.theme || "obsidian"}
      className="flex min-h-dvh flex-1 flex-col items-center justify-start bg-[var(--bg)] text-[var(--text-primary)] transition-colors duration-300"
    >
      <ProfileView
        data={data}
        showFooter
        interactiveWall
        onWallEntryAdded={(entry, pendingApproval) => {
          if (!pendingApproval) {
            setData((prev) =>
              prev ? { ...prev, entries: [entry, ...prev.entries] } : prev
            );
          }
        }}
      />
    </main>
  );
}
