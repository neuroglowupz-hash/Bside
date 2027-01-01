import type { Metadata } from "next";
import { QuizMaker } from "@/components/QuizMaker";

const title = "How well do your friends know you?";
const description = "Make your own friend quiz in under a minute. You only tap.";

export const metadata: Metadata = {
  title: `${title} | mybside.in`,
  description,
  openGraph: { title, description, url: "/make", type: "website" },
};

export default function MakePage() {
  return <QuizMaker />;
}
