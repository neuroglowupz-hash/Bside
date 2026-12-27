import React, { Suspense } from "react";
import type { Metadata } from "next";
import { INITIAL_DEMO_DATA } from "@/lib/demo-data";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { FullProfile, Profile, ScrapbookPhoto, WallEntry } from "@/lib/types";
import { normalizeUsername } from "@/lib/validation";
import { ProfileSkeleton } from "@/components/ProfileSkeleton";
import { PublicProfileClient } from "@/components/PublicProfileClient";

interface PageProps {
  params: Promise<{ username: string }>;
}

export async function generateStaticParams() {
  return [{ username: "kai" }];
}

async function fetchProfileServer(rawUsername: string): Promise<FullProfile | null> {
  const username = normalizeUsername(rawUsername);
  if (!username) return null;

  const supabase = await getSupabaseServerClient();
  if (supabase) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("username", username)
      .maybeSingle();

    if (!profile) {
      return username === "kai" ? INITIAL_DEMO_DATA.kai : null;
    }

    const [{ data: photos }, { data: entries }] = await Promise.all([
      supabase
        .from("scrapbook_photos")
        .select("*")
        .eq("profile_id", profile.id)
        .order("position", { ascending: true }),
      supabase
        .from("wall_entries")
        .select("*")
        .eq("profile_id", profile.id)
        .eq("is_approved", true)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

    return {
      profile: profile as Profile,
      photos: (photos || []) as ScrapbookPhoto[],
      entries: (entries || []) as WallEntry[],
    };
  }

  return INITIAL_DEMO_DATA[username] || null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username: raw } = await params;
  const username = normalizeUsername(raw);
  const loaded = await fetchProfileServer(username);

  if (!loaded) {
    return {
      title: `@${username} is unclaimed — bside.in`,
      description: `Claim @${username} on bside.in — a tactile digital scrapbook and live wall.`,
      openGraph: {
        title: `@${username} — bside.in`,
        description: `@${username} is unclaimed. Claim your personal B-side.`,
        siteName: "bside.in",
      },
      twitter: {
        card: "summary",
        title: `@${username} — bside.in`,
        description: `@${username} is unclaimed. Claim your personal B-side.`,
      },
    };
  }

  const title = `@${loaded.profile.username} — bside.in`;
  const description =
    loaded.profile.status_text ||
    `${loaded.profile.display_name || loaded.profile.username}'s digital scrapbook and wall on bside.in.`;
  const image = loaded.photos[0]?.image_url || loaded.profile.avatar_url || undefined;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: "bside.in",
      type: "profile",
      images: image ? [{ url: image, alt: title }] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

async function PublicProfileLoader({ params }: PageProps) {
  const { username: raw } = await params;
  const username = normalizeUsername(raw);
  const initialData = await fetchProfileServer(username);
  return <PublicProfileClient username={username} initialData={initialData} />;
}

export default function PublicProfilePage({ params }: PageProps) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <PublicProfileLoader params={params} />
    </Suspense>
  );
}
