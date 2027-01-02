import type { Metadata } from "next";
import { AccountScreen } from "@/components/AccountScreen";

export const metadata: Metadata = { title: "Log in — mybside.in", robots: { index: false } };

export default function LogInPage() {
  return <AccountScreen mode="login" />;
}
