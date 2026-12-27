import { DEMO_PROFILE_ID, INITIAL_DEMO_DATA } from "./demo-data";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "./supabase/client";
import type {
  FullProfile,
  Profile,
  ScrapbookPhoto,
  WallEntry,
  WallEntryType,
} from "./types";
import {
  normalizeUsername,
  safeUrl,
  sanitizeDoodlePathData,
  validateUsername,
} from "./validation";

const LOCAL_STORE_KEY = "bside_local_store_v2";
const LOCAL_ACTIVE_USER_KEY = "bside_local_active_username";
const LOCAL_SESSION_KEY = "bside_local_demo_signed_in";
const COOLDOWN_PREFIX = "bside_wall_cooldown_";
export const WALL_COOLDOWN_MS = 60 * 1000;

type LocalStore = Record<string, FullProfile>;

function cloneInitialStore(): LocalStore {
  return JSON.parse(JSON.stringify(INITIAL_DEMO_DATA)) as LocalStore;
}

function readLocalStore(): LocalStore {
  if (typeof window === "undefined") return cloneInitialStore();
  try {
    const raw = window.localStorage.getItem(LOCAL_STORE_KEY);
    if (!raw) {
      const seeded = cloneInitialStore();
      window.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as LocalStore;
    if (!parsed || typeof parsed !== "object") return cloneInitialStore();
    return parsed;
  } catch {
    return cloneInitialStore();
  }
}

function writeLocalStore(store: LocalStore) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
  } catch {
    // Handle storage quota silently
  }
}

export function isLocalDemoSignedIn(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(LOCAL_SESSION_KEY) === "true";
}

export function setLocalDemoSignedIn(signedIn: boolean) {
  if (typeof window === "undefined") return;
  if (signedIn) {
    window.localStorage.setItem(LOCAL_SESSION_KEY, "true");
  } else {
    window.localStorage.removeItem(LOCAL_SESSION_KEY);
  }
}

export function getLocalActiveUsername(): string {
  if (typeof window === "undefined") return "kai";
  return window.localStorage.getItem(LOCAL_ACTIVE_USER_KEY) || "kai";
}

export function setLocalActiveUsername(username: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_ACTIVE_USER_KEY, normalizeUsername(username));
}

export function getWallCooldownRemaining(username: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const key = `${COOLDOWN_PREFIX}${normalizeUsername(username)}`;
    const lastTs = Number(window.localStorage.getItem(key) || "0");
    if (!lastTs) return 0;
    const remaining = WALL_COOLDOWN_MS - (Date.now() - lastTs);
    return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
  } catch {
    return 0;
  }
}

export function markWallPosted(username: string) {
  if (typeof window === "undefined") return;
  try {
    const key = `${COOLDOWN_PREFIX}${normalizeUsername(username)}`;
    window.localStorage.setItem(key, String(Date.now()));
  } catch {
    // Ignore storage error
  }
}

export async function checkUsernameAvailability(
  rawUsername: string,
  ignoreProfileId?: string
): Promise<{
  available: boolean;
  normalized: string;
  error?: string;
}> {
  const check = validateUsername(rawUsername);
  if (!check.valid) {
    return { available: false, normalized: check.normalized, error: check.error };
  }

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    let query = supabase
      .from("profiles")
      .select("id")
      .eq("username", check.normalized)
      .limit(1);

    if (ignoreProfileId) {
      query = query.neq("id", ignoreProfileId);
    }

    const { data, error } = await query;
    if (error) {
      return {
        available: false,
        normalized: check.normalized,
        error: "could not check right now",
      };
    }
    return {
      available: !data || data.length === 0,
      normalized: check.normalized,
    };
  }

  const store = readLocalStore();
  const existing = store[check.normalized];
  const taken = Boolean(existing && existing.profile.id !== ignoreProfileId);
  return { available: !taken, normalized: check.normalized };
}

export async function fetchFullProfileClient(
  rawUsername: string,
  includeUnapproved = false
): Promise<FullProfile | null> {
  const username = normalizeUsername(rawUsername);
  if (!username) return null;

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("username", username)
      .maybeSingle();

    if (error || !profile) return null;

    const [{ data: photos }, entriesQuery] = await Promise.all([
      supabase
        .from("scrapbook_photos")
        .select("*")
        .eq("profile_id", profile.id)
        .order("position", { ascending: true }),
      includeUnapproved
        ? supabase
            .from("wall_entries")
            .select("*")
            .eq("profile_id", profile.id)
            .order("is_pinned", { ascending: false })
            .order("created_at", { ascending: false })
        : supabase
            .from("wall_entries")
            .select("*")
            .eq("profile_id", profile.id)
            .eq("is_approved", true)
            .order("is_pinned", { ascending: false })
            .order("created_at", { ascending: false }),
    ]);

    return {
      profile: profile as Profile,
      photos: (photos || []) as ScrapbookPhoto[],
      entries: (entriesQuery.data || []) as WallEntry[],
    };
  }

  const store = readLocalStore();
  const found = store[username];
  if (!found) return null;

  const entries = [...found.entries]
    .filter((entry) => includeUnapproved || entry.is_approved)
    .sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  return {
    profile: { ...found.profile },
    photos: [...found.photos].sort((a, b) => a.position - b.position),
    entries,
  };
}

export async function createWallEntry(params: {
  profileId: string;
  username: string;
  authorName: string;
  entryType: WallEntryType;
  content: string;
  songUrl?: string | null;
  doodleSvg?: string | null;
}): Promise<{ entry: WallEntry | null; pendingApproval: boolean; error?: string }> {
  const cleanAuthor = params.authorName.trim().slice(0, 24) || "anon";
  const cleanContent = params.content.trim().slice(0, 200);
  const cleanSongUrl = params.songUrl ? safeUrl(params.songUrl) : null;
  const cleanDoodle =
    params.entryType === "doodle" ? sanitizeDoodlePathData(params.doodleSvg) : null;

  if (params.entryType === "doodle" && !cleanDoodle) {
    return { entry: null, pendingApproval: false, error: "draw something first" };
  }
  if (params.entryType !== "doodle" && !cleanContent && !cleanSongUrl) {
    return { entry: null, pendingApproval: false, error: "write something first" };
  }

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("wall_entries")
      .insert({
        profile_id: params.profileId,
        author_name: cleanAuthor,
        entry_type: params.entryType,
        content: cleanContent,
        song_url: cleanSongUrl,
        doodle_svg: cleanDoodle,
      })
      .select("*")
      .single();

    if (error) {
      return { entry: null, pendingApproval: false, error: error.message };
    }
    const created = data as WallEntry;
    return { entry: created, pendingApproval: !created.is_approved };
  }

  const store = readLocalStore();
  const targetKey = Object.keys(store).find(
    (k) =>
      store[k].profile.id === params.profileId ||
      k === normalizeUsername(params.username)
  );
  if (!targetKey) {
    return { entry: null, pendingApproval: false, error: "profile not found" };
  }

  const target = store[targetKey];
  const isApproved = target.profile.wall_auto_approve;
  const newEntry: WallEntry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    profile_id: target.profile.id,
    author_name: cleanAuthor,
    entry_type: params.entryType,
    content: cleanContent,
    song_url: cleanSongUrl,
    doodle_svg: cleanDoodle,
    is_approved: isApproved,
    is_pinned: false,
    created_at: new Date().toISOString(),
  };

  target.entries = [newEntry, ...target.entries];
  writeLocalStore(store);

  return { entry: newEntry, pendingApproval: !isApproved };
}

export async function getOrCreateLocalEditableProfile(
  claimedUsername?: string
): Promise<FullProfile> {
  const store = readLocalStore();
  const requested = claimedUsername ? normalizeUsername(claimedUsername) : "";

  if (requested && validateUsername(requested).valid && !store[requested]) {
    let detectedZone = "Asia/Kolkata";
    try {
      detectedZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
    } catch {
      detectedZone = "Asia/Kolkata";
    }

    const newId = `local-user-${Date.now()}`;
    const created: FullProfile = {
      profile: {
        id: newId,
        username: requested,
        display_name: requested,
        avatar_url: null,
        status_text: "just arrived",
        timezone: detectedZone,
        theme: "obsidian",
        monochrome_mode: true,
        pinned_song: {
          title: "Space Song",
          artist: "Beach House",
          url: "https://open.spotify.com/track/7H0ya83CMmgFcOhw0UB6ow",
        },
        socials: {},
        wall_auto_approve: true,
        created_at: new Date().toISOString(),
      },
      photos: [],
      entries: [],
    };
    store[requested] = created;
    writeLocalStore(store);
    setLocalActiveUsername(requested);
    return created;
  }

  const active = getLocalActiveUsername();
  if (store[active]) return store[active];
  if (store.kai) return store.kai;

  const seeded = cloneInitialStore();
  writeLocalStore(seeded);
  return seeded.kai;
}

export async function saveLocalProfileChanges(
  previousUsername: string,
  updated: FullProfile
): Promise<{ success: boolean; error?: string }> {
  const store = readLocalStore();
  const oldKey = normalizeUsername(previousUsername);
  const newKey = normalizeUsername(updated.profile.username);

  const check = validateUsername(newKey);
  if (!check.valid) return { success: false, error: check.error };

  if (newKey !== oldKey && store[newKey]) {
    return { success: false, error: `@${newKey} is already taken` };
  }

  if (newKey !== oldKey) {
    delete store[oldKey];
  }

  store[newKey] = {
    profile: { ...updated.profile, username: newKey },
    photos: updated.photos.slice(0, 3).map((p, idx) => ({ ...p, position: idx + 1 })),
    entries: updated.entries,
  };
  writeLocalStore(store);
  setLocalActiveUsername(newKey);
  return { success: true };
}

export async function uploadMediaAsset(params: {
  userId: string;
  folder: "avatars" | "scrapbook";
  blob: Blob;
  dataUrl: string;
  mimeType: string;
}): Promise<string> {
  const supabase = getSupabaseBrowserClient();
  if (
    supabase &&
    params.userId !== DEMO_PROFILE_ID &&
    !params.userId.startsWith("local-")
  ) {
    const ext = params.mimeType === "image/webp" ? "webp" : "jpg";
    const filePath = `${params.userId}/${params.folder}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}.${ext}`;

    const { error } = await supabase.storage
      .from("bside-media")
      .upload(filePath, params.blob, {
        contentType: params.mimeType,
        cacheControl: "31536000",
        upsert: true,
      });

    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }

    const { data } = supabase.storage.from("bside-media").getPublicUrl(filePath);
    return data.publicUrl;
  }

  return params.dataUrl;
}

export function getBackendMode(): "supabase" | "demo" {
  return isSupabaseConfigured() ? "supabase" : "demo";
}
