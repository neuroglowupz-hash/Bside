import type { Metadata } from "next";
import { AccountScreen } from "@/components/AccountScreen";

export const metadata: Metadata = { title: "Sign up — mybside.in", robots: { index: false } };

export default function SignUpPage() {
  return <AccountScreen mode="signup" />;
}
