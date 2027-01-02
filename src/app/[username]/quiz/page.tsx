import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DemoProfile, PublicProfile } from "@/components/PublicProfile";
import { getBundle } from "@/lib/data";
import { isLive } from "@/lib/supabase";
import { usernameProblem, USERNAME_RE } from "@/lib/username";

/** The same page as /name, opened on its quiz. */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ username: string }> };

const load = cache(async (username: string) => (USERNAME_RE.test(username) ? getBundle(username) : null));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const username = decodeURIComponent((await params).username).toLowerCase();
  const bundle = await load(username);
  const name = bundle?.profile.display_name || `@${username}`;
  const title = `How well do you know ${name}?`;
  const count = bundle?.quiz?.questions.length;
  const description = count ? `${count} ${count === 1 ? "question" : "questions"}, one go. Can you get them all?` : "A page on mybside.in";
  // The picture comes from opengraph-image.tsx beside this file.
  return {
    title,
    description,
    alternates: bundle ? { canonical: `/${username}/quiz` } : undefined,
    openGraph: { title, description, url: `/${username}/quiz`, type: "profile" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function QuizPage({ params }: Props) {
  const username = decodeURIComponent((await params).username).toLowerCase();
  const bundle = await load(username);
  if (bundle) return <PublicProfile bundle={bundle} quizFirst />;
  if (!isLive && !usernameProblem(username)) return <DemoProfile username={username} quizFirst />;
  notFound();
}
