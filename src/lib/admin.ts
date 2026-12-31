/** The admin page's data. On the live site the database checks every call (schema.sql). */
import { clearDemoReport, readDemoReports, readDemoRoll, readDemoWall, readPublished, readRequest, readReserved, writePublished, writeRequest, writeReserved } from "./data";
import { setItem } from "./device";
import { isLive, supabase } from "./supabase";

export interface Overview {
  pages: number;
  posts: { kind: "note" | "photo"; id: string; username: string; author: string; text: string; reports: number }[];
  flagged: { username: string; reports: number; reason: string }[];
  requests: { username: string; instagram: string }[];
  suspended: string[];
  verified: string[];
  reserved: string[];
}

export interface Person {
  id: string;
  email: string;
  joined: string;
  seen: string | null;
  username: string | null;
  name: string;
  active: string | null;
  suspended: boolean;
  verified: boolean;
  visits: number;
  planes: number;
  taps: number;
  notes: number;
  photos: number;
  links: number;
}

export interface Visit {
  at: string;
  username: string;
  device: string;
  browser: string;
  country: string;
  referrer: string;
}

export interface Tally {
  name: string;
  n: number;
}

export interface People {
  totals: { accounts: number; pages: number; visits: number; day: number; week: number; taps: number };
  people: Person[];
  visits: Visit[];
  devices: Tally[];
  browsers: Tally[];
  countries: Tally[];
  referrers: Tally[];
}

/** Demo mode has no other people to show. */
function demoPeople(): People {
  const pages = readPublished() ? 1 : 0;
  return { totals: { accounts: 0, pages, visits: 0, day: 0, week: 0, taps: 0 }, people: [], visits: [], devices: [], browsers: [], countries: [], referrers: [] };
}

/** Null means this account is not an admin. */
export async function adminPeople(): Promise<People | null> {
  if (!isLive) return demoPeople();
  const { data, error } = await supabase().rpc("admin_people");
  return error ? null : (data as People);
}

/** The email this browser is logged in with, if any. */
export async function signedInAs(): Promise<string> {
  if (!isLive) return "";
  const { data } = await supabase().auth.getSession();
  return data.session?.user.email ?? "";
}

export async function adminSignOut() {
  if (isLive) await supabase().auth.signOut();
}

export type AdminAction =
  | "reserve" | "unreserve" | "remove_note" | "keep_note" | "remove_photo" | "keep_photo"
  | "suspend" | "unsuspend" | "dismiss" | "approve" | "reject" | "unverify" | "take_name";

function demoOverview(): Overview {
  const page = readPublished()?.profile;
  const reports = readDemoReports();
  const request = readRequest();
  const flagged = reports.filter((r) => r.kind === "page");
  return {
    pages: page ? 1 : 0,
    posts: reports.flatMap((r) => (r.kind === "page" ? [] : [{ kind: r.kind, id: r.id, username: r.username, author: r.author, text: r.text, reports: 1 }])),
    flagged: flagged.length ? [{ username: flagged[0].username, reports: flagged.length, reason: flagged[flagged.length - 1].text }] : [],
    requests: page && request?.status === "pending" ? [{ username: page.username, instagram: request.instagram }] : [],
    suspended: page?.suspended ? [page.username] : [],
    verified: page?.verified ? [page.username] : [],
    reserved: readReserved(),
  };
}

function demoAct(action: AdminAction, target: string) {
  const name = target.toLowerCase();
  if (action === "reserve") return writeReserved([...new Set([...readReserved(), name])]);
  if (action === "unreserve") return writeReserved(readReserved().filter((n) => n !== name));

  if (/_(note|photo)$/.test(action)) {
    const report = readDemoReports().find((r) => r.id === target);
    if (report && action === "remove_note") setItem(`bside:demo:wall:${report.username}`, JSON.stringify(readDemoWall(report.username).filter((e) => e.id !== target)));
    if (report && action === "remove_photo") setItem(`bside:demo:roll:${report.username}`, JSON.stringify(readDemoRoll(report.username).filter((p) => p.id !== target)));
    const live = readPublished();
    if (live && action.startsWith("remove")) writePublished({ ...live, entries: live.entries.filter((e) => e.id !== target), roll: live.roll.filter((p) => p.id !== target) });
    return clearDemoReport(target, action.startsWith("keep"));
  }

  const bundle = readPublished();
  if (action === "dismiss") return clearDemoReport(`page:${name}`, false);
  if (!bundle || bundle.profile.username !== name) throw new Error("No page has that name.");
  const profile = { ...bundle.profile };
  if (action === "suspend") { profile.suspended = true; clearDemoReport(`page:${name}`, false); }
  if (action === "unsuspend") profile.suspended = false;
  if (action === "unverify") { profile.verified = false; profile.verified_instagram = ""; }
  const request = readRequest();
  if (action === "approve" && request) {
    profile.verified = true;
    profile.verified_instagram = request.instagram;
    writeRequest({ ...request, status: "approved" });
  }
  if (action === "reject" && request) writeRequest({ ...request, status: "rejected" });
  if (action === "take_name") {
    writeReserved([...new Set([...readReserved(), name])]);
    profile.username = "freed.name";
    profile.verified = false;
    profile.verified_instagram = "";
  }
  writePublished({ ...bundle, profile });
}

/** Null means this account is not an admin. */
export async function adminOverview(): Promise<Overview | null> {
  if (!isLive) return demoOverview();
  const { data, error } = await supabase().rpc("admin_overview");
  return error ? null : (data as Overview);
}

export async function adminAct(action: AdminAction, target: string): Promise<void> {
  if (!isLive) return demoAct(action, target);
  const { error } = await supabase().rpc("admin_act", { action, target });
  if (error) throw new Error(/No page/.test(error.message) ? "No page has that name." : "That did not go through.");
}
