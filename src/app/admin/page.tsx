import type { Metadata } from "next";
import { Admin } from "@/components/Admin";

export const metadata: Metadata = { title: "Admin — bside.in", robots: { index: false } };

export default function AdminPage() {
  return <Admin />;
}
