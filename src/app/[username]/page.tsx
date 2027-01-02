import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DemoProfile, PublicProfile } from "@/components/PublicProfile";
import { getBundle } from "@/lib/data";
import { isLive } from "@/lib/supabase";
import { usernameProblem, USERNAME_RE } from "@/lib/username";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ username: string }> };

const load = cache(async (username: string) => (USERNAME_RE.test(username) ? getBundle(username) : null));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const username = decodeURIComponent((await params).username).toLowerCase();
  const bundle = await load(username);
  const title = `@${username} — mybside.in`;
  const question = bundle?.profile.question;
  const description = question
    ? `${question} Answer on my wall.`
    : bundle?.profile.status_text || "A page on mybside.in";
  const image = bundle?.photos[0]?.image_url;
  return {
    title,
    description,
    alternates: bundle ? { canonical: `/${username}` } : undefined,
    openGraph: { title, description, url: `/${username}`, type: "profile", images: image ? [image] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
  };
}

export default async function ProfilePage({ params }: Props) {
  const username = decodeURIComponent((await params).username).toLowerCase();
  const bundle = await load(username);
  if (bundle) {
    const first = [bundle.profile.avatar_url, ...bundle.photos.map((p) => p.image_url), bundle.profile.pinned_song?.art];
    return (
      <>
        {first.map((url) => url && <link key={url} rel="preload" as="image" href={url} />)}
        <PublicProfile bundle={bundle} />
      </>
    );
  }
  if (!isLive && !usernameProblem(username)) return <DemoProfile username={username} />;
  notFound();
}
