"use client";

import { useEffect, useState } from "react";
import { Confetti } from "./Confetti";
import { daysToBirthday } from "@/lib/extras";
import type { Profile } from "@/lib/types";

/** A countdown that brings friends back, and a party on the day. */
export function Birthday({ profile }: { profile: Profile }) {
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => {
    setDays(daysToBirthday(profile.birthday, profile.timezone));
  }, [profile.birthday, profile.timezone]);
  const owner = profile.display_name || profile.username;
  if (days === null || days > 30) return null;
  return (
    <p className={`birthday cut ${days === 0 ? "today" : ""}`}>
      {days === 0 && <Confetti />}
      {days === 0 ? `It is ${owner}'s birthday today. Leave a wish on the wall.` : `${owner}'s birthday is ${days === 1 ? "tomorrow" : `in ${days} days`}.`}
    </p>
  );
}
