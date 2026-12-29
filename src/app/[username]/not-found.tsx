"use client";

import { usePathname } from "next/navigation";
import { NotDeveloped } from "@/components/NotDeveloped";

export default function ProfileNotFound() {
  const path = usePathname();
  return <NotDeveloped username={decodeURIComponent(path.split("/")[1] ?? "")} />;
}
