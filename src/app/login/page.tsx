import type { Metadata } from "next";
import { AccountScreen } from "@/components/AccountScreen";

export const metadata: Metadata = { title: "Log in — mybside.in" };

export default function LogInPage() {
  return <AccountScreen mode="login" />;
}
