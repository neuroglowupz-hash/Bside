"use client";

import React, { useEffect, useState } from "react";
import { INITIAL_DEMO_DATA } from "@/lib/demo-data";
import { fetchFullProfileClient } from "@/lib/data";
import type { FullProfile } from "@/lib/types";
import { ProfileView } from "./ProfileView";

export function LandingDemo() {
  const [data, setData] = useState<FullProfile>(INITIAL_DEMO_DATA.kai);

  useEffect(() => {
    let active = true;
    fetchFullProfileClient("kai").then((loaded) => {
      if (active && loaded) {
        setData(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <ProfileView
      data={data}
      isFramedCard
      showFooter
      interactiveWall
      onWallEntryAdded={(entry, pendingApproval) => {
        if (!pendingApproval) {
          setData((prev) => ({
            ...prev,
            entries: [entry, ...prev.entries],
          }));
        }
      }}
    />
  );
}
