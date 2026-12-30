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

export interface AuthSettings {
  /** Google sign-in is switched on for this project. */
  google: boolean;
}

let asked: Promise<AuthSettings> | null = null;

/** Which ways of signing in the database has switched on, so no dead button is shown. */
export function authSettings(): Promise<AuthSettings> {
  if (!isLive) return Promise.resolve({ google: true });
  asked ??= fetch(`${url}/auth/v1/settings`, { headers: { apikey: key! } })
    .then((r) => r.json())
    .then((d: { external?: { google?: boolean } }) => ({ google: !!d.external?.google }))
    .catch(() => ({ google: false }));
  return asked;
}
