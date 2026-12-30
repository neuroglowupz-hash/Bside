import type { Metadata } from "next";
import { Studio } from "@/components/Studio";

export const metadata: Metadata = { title: "Studio — mybside.in", robots: { index: false } };

export default function EditPage() {
  return <Studio />;
}
