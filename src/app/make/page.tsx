import type { Metadata } from "next";
import { QuizMaker } from "@/components/QuizMaker";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta(
  "/make",
  "How well do your friends know you? Make a friend quiz | bside",
  "Make your own friend quiz in under a minute, free. You only tap. Send the link and see who knows you best.",
  { url: "/make/opengraph-image", alt: "How well do your friends know you?" },
);

export default function MakePage() {
  return <QuizMaker />;
}
