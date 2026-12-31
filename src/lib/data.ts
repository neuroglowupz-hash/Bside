import { isLive, supabase } from "./supabase";
import { isDoodle } from "./doodle";
import { isAhead, nextMidnight } from "./dates";
import { sampleBundle, sampleProfile } from "./sample";
import { getFile, getItem, removeItem, setFile, setItem } from "./device";
import { dataUrlToBlob } from "./image";
import { usernameProblem } from "./username";
import { cleanQuiz } from "./quiz";
import type { BadgeRequest, Counts, NewWallEntry, Photo, Profile, ProfileBundle, Quiz, QuizScore, RollPhoto, WallEntry } from "./types";

/** What a page looks like before its owner has added anything. */
export const blankProfile = (id: string, username: string, timezone = "UTC"): Profile => ({
  id,
  username,
  display_name: "",
  avatar_url: null,
  status_text: "",
  timezone,
  theme: "y2k_daisy",
  photo_layout: "polaroid",
  analog_filter: true,
  photo_filter: "warm",
  stickers: ["postage_stamp"],
  pinned_song: null,
  socials: {},
  links: [],
  wall_auto_approve: false,
  question: "",
  question_set_at: null,
  capsule_title: "",
  capsule_opens_at: null,
  roll_enabled: true,
  verified: false,
  verified_instagram: "",
  suspended: false,
  birthday: "",
  right_now: {},
  date_stamp: true,
});

const DRAFT_KEY = "bside:draft";
const PUBLISHED_KEY = "bside:demo:published";
const SONG_KEY = "bside:songfile";
const wallKey = (username: string) => `bside:demo:wall:${username}`;
const rollKey = (username: string) => `bside:demo:roll:${username}`;
const REPORTED_KEY = "bside:reported";

const readJson = <T,>(key: string): T | null => {
  try {
    const raw = getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

let songAddress: { blob: Blob; url: string } | null = null;

/** A temporary address for the audio file kept on this device. */
export function deviceSongUrl(): string | null {
  const blob = getFile(SONG_KEY);
  if (!blob) return null;
  if (songAddress?.blob !== blob) songAddress = { blob, url: URL.createObjectURL(blob) };
  return songAddress.url;
}

export function keepSongFile(blob: Blob): string {
  setFile(SONG_KEY, blob);
  return deviceSongUrl()!;
}

function readPage(key: string): ProfileBundle | null {
  const saved = readJson<ProfileBundle>(key);
  if (!saved?.profile) return null;
  const profile = { ...blankProfile(saved.profile.id, saved.profile.username), ...saved.profile };
  // Pages kept before there were filters only had warm on or off.
  if (!saved.profile.photo_filter) profile.photo_filter = saved.profile.analog_filter === false ? "none" : "warm";
  if (profile.pinned_song?.file === "device") {
    const url = deviceSongUrl();
    profile.pinned_song = url ? { ...profile.pinned_song, url } : null;
  }
  return { profile, photos: saved.photos ?? [], entries: saved.entries ?? [], roll: saved.roll ?? [], sealed: 0, developing: 0, quiz: saved.quiz ?? null };
}

const writePage = (key: string, bundle: ProfileBundle) => {
  const song = bundle.profile.pinned_song;
  const profile = song?.file === "device" ? { ...bundle.profile, pinned_song: { ...song, url: "" } } : bundle.profile;
  setItem(key, JSON.stringify({ ...bundle, profile }));
};

/** The page being built on this device, saved as you go. */
export function readDraft(): ProfileBundle | null {
  // A page saved by the first preview moves to the new place once.
  const earlier = getItem("bside:demo:draft");
  if (earlier) {
    if (!getItem(DRAFT_KEY)) setItem(DRAFT_KEY, earlier);
    removeItem("bside:demo:draft");
  }
  return readPage(DRAFT_KEY);
}
export const writeDraft = (bundle: ProfileBundle) => writePage(DRAFT_KEY, bundle);
export const clearDraft = () => { removeItem(DRAFT_KEY); removeItem(SONG_KEY); };

/** Demo mode only: what "Publish" made, which /username shows. */
export const readPublished = () => readPage(PUBLISHED_KEY);
export const writePublished = (bundle: ProfileBundle) => writePage(PUBLISHED_KEY, bundle);

export const readDemoWall = (username: string) => readJson<WallEntry[]>(wallKey(username)) ?? [];
export const readDemoRoll = (username: string) => readJson<RollPhoto[]>(rollKey(username)) ?? [];

export function clearDemoInbox(username: string) {
  removeItem(wallKey(username));
  removeItem(rollKey(username));
}

export const isLocal = (profile: Profile) => !isLive || profile.id === sampleProfile.id;

export const tidyEntries = (rows: WallEntry[]) =>
  rows.map((r) => ({ ...r, doodle_data: isDoodle(r.doodle_data) ? r.doodle_data : null }));

export const sortEntries = (rows: WallEntry[]) =>
  [...rows].sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || b.created_at.localeCompare(a.created_at));

/** The roll bucket is private, so each photo needs a short-lived address. */
export async function signRoll(rows: RollPhoto[]): Promise<RollPhoto[]> {
  if (!rows.length) return [];
  const { data } = await supabase().storage.from("roll").createSignedUrls(rows.map((r) => r.path), 3600);
  return rows.map((r, i) => ({ ...r, image_url: data?.[i]?.signedUrl ?? "" })).filter((r) => r.image_url);
}

/** Public read of one page. Safe to call on the server. */
export async function getBundle(username: string): Promise<ProfileBundle | null> {
  if (username === sampleProfile.username) return sampleBundle();
  if (!isLive) return null;
  const db = supabase();
  const { data: profile, error } = await db.from("profiles").select("*").eq("username", username).maybeSingle();
  if (error) throw new Error(error.message);
  if (!profile) return null;
  const now = new Date().toISOString();
  const [photos, entries, roll, counts] = await Promise.all([
    db.from("scrapbook_photos").select("id,image_url,caption,position,taken_on").eq("profile_id", profile.id).order("position"),
    db.from("wall_entries").select("*").eq("profile_id", profile.id).eq("is_approved", true)
      .or(`opens_at.is.null,opens_at.lte.${now}`)
      .order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(60),
    db.from("roll_photos").select("*").eq("profile_id", profile.id).eq("is_approved", true).lte("shows_at", now)
      .order("shows_at", { ascending: false }).limit(24),
    db.rpc("waiting_counts", { page: profile.id }),
  ]);
  const [quiz, board, tally] = await Promise.all([
    db.rpc("quiz_questions", { page: profile.id }),
    db.rpc("quiz_board", { page: profile.id }),
    db.from("page_counts").select("visits,planes").eq("profile_id", profile.id).maybeSingle(),
  ]);
  const count = (counts.data as { sealed: number; developing: number }[] | null)?.[0];
  return {
    profile: profile as Profile,
    photos: (photos.data ?? []) as Photo[],
    entries: tidyEntries((entries.data ?? []) as WallEntry[]),
    roll: await signRoll((roll.data ?? []) as RollPhoto[]),
    sealed: count?.sealed ?? 0,
    developing: count?.developing ?? 0,
    quiz: quiz.data ? { questions: quiz.data as Quiz["questions"], answers: [] } : null,
    scores: (board.data ?? []) as QuizScore[],
    counts: (tally.data ?? { visits: 0, planes: 0 }) as Counts,
  };
}

export async function isUsernameFree(username: string): Promise<boolean> {
  if (usernameProblem(username)) return false;
  if (!isLive) return !readReserved().includes(username);
  // Counts reserved names, and frees names on unsecured pages nobody has used for 30 days.
  const { data, error } = await supabase().rpc("name_available", { wanted: username });
  if (error) throw new Error(error.message);
  return data === true;
}

const localId = () => `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

/**
 * Leave something on a wall. Returns the entry as the visitor should see it.
 * The database decides whether it shows straight away (see schema.sql).
 */
export async function postEntry(profile: Profile, input: NewWallEntry, keep: boolean): Promise<WallEntry> {
  const local: WallEntry = {
    ...input,
    opens_at: input.opens_at && isAhead(profile.capsule_opens_at) ? profile.capsule_opens_at : null,
    answer_to: input.answer_to ? profile.question || null : null,
    id: localId(),
    profile_id: profile.id,
    is_approved: profile.wall_auto_approve,
    is_pinned: false,
    report_count: 0,
    reviewed: false,
    owner_heart: false,
    owner_reply: "",
    created_at: new Date().toISOString(),
  };
  if (!keep) return local;
  if (isLocal(profile)) {
    setItem(wallKey(profile.username), JSON.stringify([local, ...readDemoWall(profile.username)].slice(0, 60)));
    return local;
  }
  // No .select() here: visitors may not read entries that are waiting for approval.
  const { error } = await supabase().from("wall_entries").insert({ ...input, profile_id: profile.id });
  if (error) throw new Error("That did not reach the wall. Wait a minute and try again.");
  return local;
}

/** A friend's photo. It always waits for the owner, and shows from the next day. */
export async function addRollPhoto(
  profile: Profile,
  photo: { blob: Blob; dataUrl: string; author_name: string; caption: string },
  keep: boolean,
): Promise<RollPhoto> {
  const local: RollPhoto = {
    id: localId(),
    profile_id: profile.id,
    author_name: photo.author_name,
    caption: photo.caption,
    path: "",
    image_url: photo.dataUrl,
    is_approved: false,
    shows_at: nextMidnight(),
    created_at: new Date().toISOString(),
    report_count: 0,
    reviewed: false,
  };
  if (!keep) return local;
  if (isLocal(profile)) {
    setItem(rollKey(profile.username), JSON.stringify([local, ...readDemoRoll(profile.username)].slice(0, 12)));
    return local;
  }
  const path = `${profile.id}/${crypto.randomUUID()}.${photo.blob.type === "image/webp" ? "webp" : "jpg"}`;
  const db = supabase();
  const sent = await db.storage.from("roll").upload(path, photo.blob, { contentType: photo.blob.type });
  if (sent.error) throw new Error("That photo did not upload. The roll may be full for today.");
  const { error } = await db.from("roll_photos").insert({ profile_id: profile.id, path, author_name: photo.author_name, caption: photo.caption });
  if (error) throw new Error("That photo did not reach the roll. Try again later.");
  return local;
}


/* ───────── Reports, badge requests and reserved names ───────── */

export interface DemoReport {
  kind: "note" | "photo" | "page";
  id: string;
  username: string;
  author: string;
  text: string;
}

const REPORTS_KEY = "bside:demo:reports";
export const readDemoReports = () => readJson<DemoReport[]>(REPORTS_KEY) ?? [];
const addDemoReport = (report: DemoReport) => setItem(REPORTS_KEY, JSON.stringify([...readDemoReports(), report].slice(-50)));

/** The admin has dealt with it. "Keep" also shows it again to whoever reported it. */
export function clearDemoReport(id: string, showAgain: boolean) {
  setItem(REPORTS_KEY, JSON.stringify(readDemoReports().filter((r) => r.id !== id)));
  if (showAgain) setItem(REPORTED_KEY, JSON.stringify(readReported().filter((x) => x !== id)));
}

export const readReserved = () => readJson<string[]>("bside:demo:reserved") ?? [];
export const writeReserved = (names: string[]) => setItem("bside:demo:reserved", JSON.stringify(names));
export const readRequest = () => readJson<BadgeRequest>("bside:demo:request");
export const writeRequest = (request: BadgeRequest) => setItem("bside:demo:request", JSON.stringify(request));

export const readReported = () => readJson<string[]>(REPORTED_KEY) ?? [];

/** Flag a note or photo. Three reports take it down until the owner or admin has looked. */
export async function reportItem(profile: Profile, kind: "note" | "photo", id: string, keep: boolean, about?: { author: string; text: string }) {
  if (!keep) return;
  if (!isLocal(profile)) {
    const { error } = await supabase().rpc("report_item", { kind, item: id });
    if (error) throw new Error("The report did not send. Try again.");
  } else if (!isLive) {
    addDemoReport({ kind, id, username: profile.username, author: about?.author ?? "", text: about?.text ?? "" });
  }
  setItem(REPORTED_KEY, JSON.stringify([...readReported(), id].slice(-200)));
}

/** Flag a whole page, for example one pretending to be someone. */
export async function reportPage(profile: Profile, reason: string) {
  if (!isLocal(profile)) {
    const { error } = await supabase().rpc("report_page", { page: profile.id, reason });
    if (error) throw new Error("The report did not send. Try again.");
  } else if (!isLive) {
    addDemoReport({ kind: "page", id: `page:${profile.username}`, username: profile.username, author: "", text: reason });
  }
}

export async function requestBadge(instagram: string) {
  if (!isLive) return writeRequest({ instagram, status: "pending" });
  const { error } = await supabase().rpc("request_verification", { handle: instagram });
  if (error) throw new Error("The request did not send. Lock your page first, then try again.");
}

export async function myBadgeRequest(userId: string): Promise<BadgeRequest | null> {
  if (!isLive) return readRequest();
  const { data } = await supabase().from("verification_requests").select("instagram,status").eq("profile_id", userId).maybeSingle();
  return data as BadgeRequest | null;
}

/**
 * Read your own published page. Null if this account has none yet.
 */
export async function loadOwn(userId: string): Promise<ProfileBundle | null> {
  const db = supabase();
  const { data: profile, error } = await db.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!profile) return null;
  const [photos, entries, roll] = await Promise.all([
    db.from("scrapbook_photos").select("id,image_url,caption,position,taken_on").eq("profile_id", userId).order("position"),
    db.from("wall_entries").select("*").eq("profile_id", userId).order("created_at", { ascending: false }).limit(200),
    db.from("roll_photos").select("*").eq("profile_id", userId).order("created_at", { ascending: false }).limit(60),
  ]);
  const [quiz, scores, tally, tapped] = await Promise.all([
    db.from("quizzes").select("questions,answers").eq("profile_id", userId).maybeSingle(),
    db.from("quiz_scores").select("player,score,total").eq("profile_id", userId).order("score", { ascending: false }).limit(50),
    db.from("page_counts").select("visits,planes").eq("profile_id", userId).maybeSingle(),
    db.from("link_taps").select("link_id,taps").eq("profile_id", userId),
  ]);
  return {
    profile: profile as Profile,
    photos: (photos.data ?? []) as Photo[],
    entries: sortEntries(tidyEntries((entries.data ?? []) as WallEntry[])),
    roll: await signRoll((roll.data ?? []) as RollPhoto[]),
    sealed: 0,
    developing: 0,
    quiz: (quiz.data ?? null) as Quiz | null,
    scores: (scores.data ?? []) as QuizScore[],
    counts: (tally.data ?? { visits: 0, planes: 0 }) as Counts,
    taps: Object.fromEntries(((tapped.data ?? []) as { link_id: string; taps: number }[]).map((r) => [r.link_id, r.taps])),
  };
}

/** Count one tap on a link. Nothing waits for it, and a failure changes nothing for the visitor. */
export function tapLink(profile: Profile, link: string) {
  if (isLocal(profile)) return;
  supabase().rpc("tap_link", { page: profile.id, link }).then(() => {}, () => {});
}

const EXTENSIONS: Record<string, string> = {
  "image/webp": "webp", "image/jpeg": "jpg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a",
  "audio/aac": "aac", "audio/ogg": "ogg", "audio/wav": "wav", "audio/x-wav": "wav", "audio/webm": "weba", "audio/flac": "flac",
};

/** Upload anything still on the device, then write the page and its photos. */
export async function publishPage(bundle: ProfileBundle, userId: string): Promise<ProfileBundle> {
  const db = supabase();
  const upload = async (bucket: string, blob: Blob) => {
    const path = `${userId}/${crypto.randomUUID()}.${EXTENSIONS[blob.type] ?? "bin"}`;
    const { error } = await db.storage.from(bucket).upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
    if (error) throw new Error("A file did not upload. Check your connection and try again.");
    return db.storage.from(bucket).getPublicUrl(path).data.publicUrl as string;
  };
  const picture = async (url: string) => {
    const blob = dataUrlToBlob(url);
    return blob ? upload("photos", blob) : url;
  };

  const failed = (code: string | undefined, message = "") =>
    new Error(
      code === "23505" ? "That username is taken. Pick another under About you."
        : /reserved/i.test(message) ? "That name is reserved. Pick another under About you."
        : /busy/i.test(message) ? "Lots of new pages right now. Try again in an hour."
        : "The page did not save. Check the details and try again.",
    );

  // A new page is written first, without its files: it holds the name, and only
  // the owner of a page may upload.
  const existing = await db.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (!existing.data) {
    const first = await db.from("profiles").insert({ ...bundle.profile, id: userId, avatar_url: null, pinned_song: null });
    if (first.error) throw failed(first.error.code, first.error.message);
  }

  let song = bundle.profile.pinned_song;
  if (song?.file === "device") {
    const blob = getFile(SONG_KEY);
    song = blob ? { ...song, url: await upload("songs", blob), file: "upload" } : null;
  }
  const profile: Profile = {
    ...bundle.profile,
    id: userId,
    pinned_song: song,
    avatar_url: bundle.profile.avatar_url ? await picture(bundle.profile.avatar_url) : null,
  };
  const written = await db.from("profiles").upsert(profile);
  if (written.error) throw failed(written.error.code, written.error.message);

  // Three at a time: quicker than one by one, and gentle on a phone connection.
  const photos: Photo[] = [];
  for (let i = 0; i < bundle.photos.length; i += 3) {
    photos.push(...(await Promise.all(bundle.photos.slice(i, i + 3).map(async (p) => ({ ...p, image_url: await picture(p.image_url) })))));
  }

  const cleared = await db.from("scrapbook_photos").delete().eq("profile_id", userId);
  if (cleared.error) throw new Error("The photos did not save. Try again.");
  if (photos.length) {
    const added = await db.from("scrapbook_photos").insert(
      photos.map((p) => ({ profile_id: userId, image_url: p.image_url, caption: p.caption, position: p.position, taken_on: p.taken_on ?? null })),
    );
    if (added.error) throw new Error("The photos did not save. Try again.");
  }

  const quiz = cleanQuiz(bundle.quiz);
  const asked = quiz
    ? await db.from("quizzes").upsert({ profile_id: userId, ...quiz })
    : await db.from("quizzes").delete().eq("profile_id", userId);
  if (asked.error) throw new Error("The quiz did not save. Try again.");

  // Tidy up files that are no longer on the page.
  const used = [profile.avatar_url, song?.url, ...photos.map((p) => p.image_url)].join(" ");
  for (const bucket of ["photos", "songs"]) {
    const { data: files } = await db.storage.from(bucket).list(userId);
    const unused = ((files ?? []) as { name: string }[]).filter((f) => !used.includes(f.name)).map((f) => `${userId}/${f.name}`);
    if (unused.length) await db.storage.from(bucket).remove(unused);
  }

  return { ...bundle, profile, photos };
}
