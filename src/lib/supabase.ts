import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** With no keys the whole app runs in demo mode: sample data, saved in this browser only. */
export const isLive = Boolean(url && key);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!isLive) throw new Error("Supabase keys are not set.");
  client ??= createClient(url!, key!);
  return client;
}
