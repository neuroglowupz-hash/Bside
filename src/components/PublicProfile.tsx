"use client";

import { useEffect, useState } from "react";
import { NotDeveloped } from "./NotDeveloped";
import { ProfileView } from "./ProfileView";
import { Stage } from "./Sheet";
import { readDraft, readPublished } from "@/lib/data";
import { ready } from "@/lib/device";
import { isAhead } from "@/lib/dates";
import { sampleBundle } from "@/lib/sample";
import { isLive, supabase } from "@/lib/supabase";
import { THEMES, type ProfileBundle, type ThemeId } from "@/lib/types";

const EditTab = () => <a className="edit-tab cut" href="/edit">Edit your page</a>;

export function PublicProfile({ bundle, quizFirst = false }: { bundle: ProfileBundle; quizFirst?: boolean }) {
  const [shown, setShown] = useState(bundle);
  const [mine, setMine] = useState(false);
  // The sample page accepts ?theme=... so all four looks are easy to see.
  useEffect(() => {
    if (bundle.profile.id !== "sample-kai") return;
    const wanted = new URLSearchParams(window.location.search).get("theme") as ThemeId | null;
    if (wanted && THEMES.some((t) => t.id === wanted)) setShown(sampleBundle(wanted));
  }, [bundle]);
  // Only the owner gets the way back to the studio, and their visit counts as using the page.
  useEffect(() => {
    if (!isLive) return;
    supabase().auth.getSession().then(({ data }) => {
      const own = data.session?.user.id === bundle.profile.id;
      setMine(own);
      if (own) supabase().rpc("touch_page").then(() => {});
    });
  }, [bundle]);
  return (
    <Stage theme={shown.profile.theme}>
      {mine && <EditTab />}
      <ProfileView bundle={shown} quizFirst={quizFirst} />
    </Stage>
  );
}

/** Demo mode only: a page you made lives in this browser, so it is read here. */
export function DemoProfile({ username, quizFirst = false }: { username: string; quizFirst?: boolean }) {
  const [bundle, setBundle] = useState<ProfileBundle | null | undefined>(undefined);
  useEffect(() => {
    ready().then(() => {
      const page = [readPublished(), readDraft()].find((p) => p?.profile.username === username);
      setBundle(page ?? null);
    });
  }, [username]);
  if (bundle === undefined) return null;
  if (!bundle) return <NotDeveloped username={username} />;
  if (bundle.profile.suspended) {
    return <main className="studio-plain"><p className="loading">This page is not available.</p></main>;
  }
  const approved = bundle.entries.filter((e) => e.is_approved);
  const roll = bundle.roll.filter((p) => p.is_approved);
  return (
    <Stage theme={bundle.profile.theme}>
      <EditTab />
      <ProfileView
        quizFirst={quizFirst}
        bundle={{
          ...bundle,
          entries: approved.filter((e) => !isAhead(e.opens_at)),
          sealed: approved.filter((e) => isAhead(e.opens_at)).length,
          roll: roll.filter((p) => !isAhead(p.shows_at)),
          developing: roll.filter((p) => isAhead(p.shows_at)).length,
        }}
      />
    </Stage>
  );
}
