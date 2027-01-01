/**
 * The small things that bring people back: the quiz, paper planes, the visitor
 * counter and birthdays. Demo mode keeps them on this device.
 */
import { clearDemoInbox, clearDraft, isLocal } from "./data";
import { getItem, removeItem, setItem } from "./device";
import { isLive, supabase } from "./supabase";
import { visitDetails } from "./visit";
import type { Counts, Profile, ProfileBundle, Quiz, QuizScore, WallEntry } from "./types";

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const countsKey = (username: string) => `bside:demo:counts:${username}`;
const scoresKey = (username: string) => `bside:demo:scores:${username}`;

export const readCounts = (username: string) => readJson<Counts>(countsKey(username), { visits: 0, planes: 0 });
export const readScores = (username: string) => readJson<QuizScore[]>(scoresKey(username), []);

const today = () => new Date().toDateString();

/**
 * Count a visit (once a day from each device) or a paper plane.
 * Returns the new totals, not counting what the page already started with.
 */
export async function bump(profile: Profile, what: "visit" | "plane"): Promise<Counts> {
  const visitedKey = `bside:visited:${profile.username}`;
  const counted = what === "visit" && getItem(visitedKey) === today();
  if (what === "visit") setItem(visitedKey, today());
  if (isLocal(profile)) {
    const now = readCounts(profile.username);
    if (!counted) {
      if (what === "visit") now.visits += 1;
      else now.planes += 1;
      setItem(countsKey(profile.username), JSON.stringify(now));
    }
    return now;
  }
  const db = supabase();
  if (!counted) await db.rpc("bump_count", { page: profile.id, what });
  // The details for the site's admin. Nothing waits for them, and a failure changes nothing.
  if (!counted && what === "visit") {
    visitDetails().then((d) => db.rpc("log_visit", { page: profile.id, ...d })).then(() => {}, () => {});
  }
  const { data } = await db.from("page_counts").select("visits,planes").eq("profile_id", profile.id).maybeSingle();
  return (data ?? { visits: 0, planes: 0 }) as Counts;
}

const best = (rows: QuizScore[]) => [...rows].sort((a, b) => b.score - a.score).slice(0, 10);

/** On the live site the database marks the answers, so a visitor never receives them. */
export async function takeQuiz(profile: Profile, quiz: Quiz, player: string, picks: number[], keep: boolean): Promise<QuizScore> {
  const who = player.trim().slice(0, 24) || "anon";
  if (!keep || isLocal(profile)) {
    const marks = picks.map((p, i) => quiz.answers[i] === p);
    const result = { player: who, score: marks.filter(Boolean).length, total: quiz.questions.length };
    if (keep) setItem(scoresKey(profile.username), JSON.stringify([...readScores(profile.username), result].slice(-50)));
    return { ...result, marks, picks };
  }
  const { data, error } = await supabase().rpc("take_quiz_marked", { page: profile.id, player: who, picks });
  const row = (data as { score: number; total: number; marks: boolean[] }[] | null)?.[0];
  if (error || !row) throw new Error(/playing/.test(error?.message ?? "") ? "Lots of people are playing. Try again in an hour." : "That did not send. Try again.");
  return { player: who, ...row, picks };
}

export async function quizBoard(profile: Profile, start: QuizScore[]): Promise<QuizScore[]> {
  if (isLocal(profile)) return best([...start, ...readScores(profile.username)]);
  const { data } = await supabase().rpc("quiz_board", { page: profile.id });
  return (data ?? start) as QuizScore[];
}

/** Days until the next birthday in the owner's time zone; 0 on the day. */
export function daysToBirthday(birthday: string, timeZone: string, now = new Date()): number | null {
  const match = /^(\d\d)-(\d\d)$/.exec(birthday);
  if (!match) return null;
  let day: string;
  try {
    day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    day = now.toISOString().slice(0, 10);
  }
  const [y, m, d] = day.split("-").map(Number);
  const from = Date.UTC(y, m - 1, d);
  let next = Date.UTC(y, Number(match[1]) - 1, Number(match[2]));
  if (next < from) next = Date.UTC(y + 1, Number(match[1]) - 1, Number(match[2]));
  return Math.round((next - from) / 86_400_000);
}

export function weekRecap(entries: WallEntry[], scores: QuizScore[], counts: Counts, now = Date.now()) {
  return {
    notes: entries.filter((e) => now - Date.parse(e.created_at) < 7 * 86_400_000).length,
    players: scores.length,
    planes: counts.planes,
    visits: counts.visits,
  };
}

/** Everything on the page, as one file the owner can keep. */
export function exportPage(bundle: ProfileBundle) {
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `bside-${bundle.profile.username || "page"}.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Takes the owner's page down for good: files first, then the page and all that hangs off it. */
export async function deletePage(userId: string, username: string) {
  if (isLive) {
    const db = supabase();
    for (const bucket of ["photos", "songs", "roll"]) {
      const { data: files } = await db.storage.from(bucket).list(userId);
      const all = ((files ?? []) as { name: string }[]).map((f) => `${userId}/${f.name}`);
      if (all.length) await db.storage.from(bucket).remove(all);
    }
    const { error } = await db.from("profiles").delete().eq("id", userId);
    if (error) throw new Error("The page was not deleted. Try again.");
  } else {
    clearDemoInbox(username);
    removeItem("bside:demo:published");
    removeItem(countsKey(username));
    removeItem(scoresKey(username));
  }
  clearDraft();
  removeItem("bside:publish");
}
