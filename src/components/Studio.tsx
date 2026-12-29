"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LINK_KINDS } from "./Links";
import { ProfileView } from "./ProfileView";
import { ShareModal } from "./ShareModal";
import { Sheet } from "./Sheet";
import { BadgePanel } from "./BadgePanel";
import { Invites } from "./Invites";
import { PageTools } from "./PageTools";
import { QuizEditor } from "./QuizEditor";
import { SignIn } from "./SignIn";
import { SongPicker } from "./SongPicker";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { WallNote } from "./WallNote";
import {
  blankProfile, clearDemoInbox, clearDraft, isUsernameFree, loadOwn, publishPage, readDemoRoll, readDemoWall, readDraft,
  readPublished, sortEntries, writeDraft, writePublished,
} from "@/lib/data";
import { freshAccount, quietOwnerId, returnedProblem, toAccount, type Account } from "@/lib/auth";
import { dayToIso, isAhead, isoToDay, shortDate } from "@/lib/dates";
import { cannotKeep, getItem, ready, removeItem, setItem } from "@/lib/device";
import { hasProfanity } from "@/lib/safety";
import { blobToDataUrl, compressPhoto } from "@/lib/image";
import { readCounts, readScores, weekRecap } from "@/lib/extras";
import { drawStoryCard, drawWallPoster } from "@/lib/storyCard";
import { isLive, supabase } from "@/lib/supabase";
import { pageLink } from "@/lib/site";
import { cleanQuiz } from "@/lib/quiz";
import { cleanUsername, usernameProblem } from "@/lib/username";
import { GOLD_STAR_NOTES, NOW_FIELDS, STICKERS, type Photo, type Profile, type ProfileBundle, type RollPhoto, type StickerId, type WallEntry } from "@/lib/types";

const DEMO_ID = "demo-owner";
/** Before publishing, the page has no account yet. */
const DEVICE_ID = "on-this-device";
const PUBLISH_PENDING = "bside:publish";
const DEMO_SECURED = "bside:demo:secured";
const QUESTIONS = [
  "Which song reminds you of me?",
  "What is our funniest memory?",
  "Where should we go next?",
  "Describe me in three words.",
  "What did you think when we first met?",
  "What would you write in my yearbook?",
  "Which food should I never cook again?",
  "What do I always say?",
  "One thing you never told me?",
  "Which movie character am I?",
  "What should I do this year?",
  "When did I last make you laugh?",
  "What do you miss about school?",
];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

function allZones(current: string): string[] {
  const list = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return list.includes(current) ? list : [current, ...list];
}

function claimedName(): string {
  const fromUrl = new URLSearchParams(window.location.search).get("claim");
  return cleanUsername(fromUrl ?? getItem("bside:claim") ?? "");
}

const fresh = (profile: Profile): ProfileBundle => ({ profile, photos: [], entries: [], roll: [], sealed: 0, developing: 0 });

/** The page kept on this device, or a blank one. A newly claimed name is applied to it. */
function deviceBundle(): ProfileBundle {
  const claim = claimedName();
  const kept = readDraft() ?? (isLive ? null : readPublished());
  if (!kept) return fresh(blankProfile(isLive ? DEVICE_ID : DEMO_ID, claim, zone()));
  return claim ? { ...kept, profile: { ...kept.profile, username: claim } } : kept;
}

/** Demo mode: notes and photos left on your published page. */
function withInbox(bundle: ProfileBundle): ProfileBundle {
  const published = readPublished();
  if (!published) return bundle;
  const name = published.profile.username;
  const notes = readDemoWall(name).filter((e) => !published.entries.some((d) => d.id === e.id));
  const shots = readDemoRoll(name).filter((p) => !published.roll.some((d) => d.id === p.id));
  return { ...bundle, entries: sortEntries([...notes, ...published.entries]), roll: [...shots, ...published.roll] };
}

function Panel({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <fieldset className="panel" id={id}>
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

export function Studio() {
  const [bundle, setBundle] = useState<ProfileBundle | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [published, setPublished] = useState(false);
  const [returning, setReturning] = useState(false);
  const [existing, setExisting] = useState<ProfileBundle | null>(null);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [justPublished, setJustPublished] = useState(false);
  const [story, setStory] = useState(false);
  const [peeking, setPeeking] = useState<string[]>([]);
  const [locking, setLocking] = useState(false);
  /** The delete button that was tapped once and waits for the second tap. */
  const [sure, setSure] = useState("");
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [poster, setPoster] = useState(false);
  const [nameCheck, setNameCheck] = useState<{ kind: "" | "free" | "no"; text: string }>({ kind: "", text: "" });
  const wanted = published ? "" : (bundle?.profile.username ?? "");
  // True while Publish is making the account, so the sign-in event does not reload the page under it.
  const publishing = useRef(false);

  const open = (next: ProfileBundle, isPublished: boolean) => {
    setBundle(next);
    setPublished(isPublished);
    setDirty(false);
  };

  /** This browser has an account: show its page. */
  async function arrive(user: { id: string; is_anonymous?: boolean; email?: string | null }) {
    const who = await freshAccount(user);
    setAccount(who);
    setReturning(false);
    const own = await loadOwn(who.id);
    const draft = readDraft();
    if (own) {
      removeItem("bside:claim");
      open(own, true);
      supabase().rpc("touch_page").then(() => {});
      // Publishing stopped half way: offer to finish, never overwrite on our own.
      if (draft && getItem(PUBLISH_PENDING) === "yes") setExisting(draft);
      return;
    }
    const mine = deviceBundle();
    open({ ...mine, profile: { ...mine.profile, id: who.id } }, false);
  }

  useEffect(() => {
    let off = () => {};
    let gone = false;
    ready().then(async () => {
      if (gone) return;
      if (!isLive) {
        const isPublished = !!readPublished();
        if (isPublished) setAccount({ id: DEMO_ID, secured: getItem(DEMO_SECURED) === "yes", email: "" });
        const next = deviceBundle();
        open(withInbox(next), isPublished);
        setDirty(isPublished && !!readDraft());
        return;
      }
      // A Google or email link that failed comes back with the reason.
      const problem = returnedProblem();
      let current = "";
      const enter = (user: { id: string; is_anonymous?: boolean; email?: string | null } | undefined) => {
        if (!user) {
          current = "";
          setAccount(null);
          open(deviceBundle(), false);
          return;
        }
        if (user.id === current) return setAccount(toAccount(user));
        current = user.id;
        if (publishing.current) return setAccount(toAccount(user));
        arrive(user)
          .then(() => problem && setMessage(problem))
          .catch(() => setMessage("Could not open your page. Check your connection and reload."));
      };
      const { data: session } = await supabase().auth.getSession();
      enter(session.session?.user);
      const { data } = supabase().auth.onAuthStateChange((_event: string, next: { user: { id: string; is_anonymous?: boolean; email?: string } } | null) => {
        // Deferred, because Supabase calls must not run inside this callback.
        window.setTimeout(() => enter(next?.user), 0);
      });
      off = () => data.subscription.unsubscribe();
    });
    return () => { gone = true; off(); };
  }, []);

  // Say whether the username can be had before Publish does.
  useEffect(() => {
    setNameCheck({ kind: "", text: "" });
    if (!wanted) return;
    const problem = usernameProblem(wanted);
    if (problem) return setNameCheck({ kind: "no", text: problem });
    let stale = false;
    const id = window.setTimeout(async () => {
      try {
        const free = await isUsernameFree(wanted);
        if (!stale) setNameCheck(free ? { kind: "free", text: `bside.in/${wanted} is free` } : { kind: "no", text: `bside.in/${wanted} is taken` });
      } catch {
        // Publish checks again, so say nothing now.
      }
    }, 400);
    return () => { stale = true; window.clearTimeout(id); };
  }, [wanted]);

  // Until it is published, every change is kept on this device as you go.
  useEffect(() => {
    if (!bundle || (isLive && published)) return;
    if (!isLive && published && !dirty) return;
    writeDraft({ ...bundle, entries: [], roll: [] });
    if (cannotKeep()) setMessage("This browser would not keep that, so it will be gone if you reload.");
  }, [bundle]);

  // A signed-in edit is only saved by pressing Save, so warn before leaving.
  useEffect(() => {
    if (!dirty || !(isLive && published)) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, published]);

  /** Publish the first time, save changes after that. */
  async function publish(page: ProfileBundle, uid: string | null) {
    if (publishing.current) return;
    const name = page.profile.username;
    const problem = usernameProblem(name);
    if (problem) {
      jump("panel-about");
      return setMessage(`Pick your username under About you. ${problem}`);
    }
    setSaving(true);
    setMessage(published ? "Saving" : "Publishing");
    try {
      if (isLive) {
        // Kept until it works, so a failed publish can be finished later.
        if (!published) { writeDraft(page); setItem(PUBLISH_PENDING, "yes"); }
        publishing.current = true;
        const owner = uid ?? (await quietOwnerId());
        setAccount((a) => a ?? { id: owner, secured: false, email: "" });
        setBundle(await publishPage({ ...page, profile: { ...page.profile, id: owner } }, owner));
        clearDraft();
      } else {
        if (!(await isUsernameFree(name))) throw new Error("That name is reserved. Pick another under About you.");
        writePublished(page);
        // Once published, the page already holds its notes and photos.
        if (published) clearDemoInbox(name);
        removeItem("bside:draft");
        setAccount((a) => a ?? { id: DEMO_ID, secured: false, email: "" });
      }
      removeItem("bside:claim");
      removeItem(PUBLISH_PENDING);
      setExisting(null);
      setDirty(false);
      if (!published) {
        setJustPublished(true);
        // The good news and the next step are at the top.
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      setPublished(true);
      setMessage(published ? "Saved. Your page is up to date." : "Published.");
    } catch (err) {
      const why = err instanceof Error ? err.message : "The page did not save. Try again.";
      if (/username|name is reserved/i.test(why)) jump("panel-about");
      setMessage(why);
    } finally {
      publishing.current = false;
      setSaving(false);
    }
  }

  function jump(id: string) {
    setView("edit");
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }

  const show = (next: "edit" | "preview") => {
    setView(next);
    window.scrollTo(0, 0);
  };

  const locked = (email: string) => {
    if (isLive) {
      // The sign-in event brings the new details; show the change at once too.
      setAccount((a) => a && { ...a, secured: true, email });
    } else {
      setItem(DEMO_SECURED, "yes");
      setAccount({ id: DEMO_ID, secured: true, email });
    }
    setMessage("Locked. This page is yours.");
  };

  if (!bundle) return <main className="studio-plain"><p className="loading" role="status">{message || "Opening your scrapbook"}</p></main>;

  if (returning) {
    return (
      <main className="studio-plain">
        <div>
          <SignIn mode="return" demo={!isLive} onDone={(email) => {
            setReturning(false);
            if (!isLive) setMessage(readPublished() ? "" : "Demo: there is no locked page on this device yet.");
            else setMessage(`Signed in as ${email}.`);
          }} />
          <button type="button" className="quiet back" onClick={() => setReturning(false)}>Back to your page</button>
        </div>
      </main>
    );
  }

  const { profile, photos, entries, roll } = bundle;
  const change = (next: (b: ProfileBundle) => ProfileBundle) => {
    setBundle((b) => b && next(b));
    setDirty(true);
  };
  const set = (patch: Partial<Profile>) => change((b) => ({ ...b, profile: { ...b.profile, ...patch } }));
  const setPhotos = (next: (list: Photo[]) => Photo[]) =>
    change((b) => ({ ...b, photos: next(b.photos).sort((a, z) => a.position - z.position) }));
  const ask = (question: string) => set({ question, question_set_at: question ? new Date().toISOString() : null });

  async function pick(file: File | undefined, use: (url: string, taken: string | null) => void) {
    if (!file) return;
    setMessage("Shrinking your photo");
    try {
      const taken = file.lastModified ? isoToDay(new Date(file.lastModified).toISOString()) : null;
      use(await blobToDataUrl(await compressPhoto(file)), taken);
      setMessage("Photo added.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "That photo could not be read.");
    }
  }

  /** Pick up to three at once; they fill the empty places in order. */
  async function pickMany(files: FileList | null) {
    const free = ([1, 2, 3] as const).filter((n) => !photos.some((p) => p.position === n));
    const chosen = Array.from(files ?? []).slice(0, free.length);
    for (let i = 0; i < chosen.length; i++) {
      const position = free[i];
      await pick(chosen[i], (url, taken) =>
        setPhotos((list) => [...list.filter((p) => p.position !== position), { id: `new-${position}-${Date.now()}`, image_url: url, caption: "", position, taken_on: taken }]));
    }
  }

  /** Demo changes to the inbox are written at once, like live ones. */
  function keepDemoInbox(nextEntries: WallEntry[], nextRoll: RollPhoto[]) {
    const live = readPublished();
    if (!live) return;
    writePublished({ ...live, entries: nextEntries, roll: nextRoll });
    clearDemoInbox(live.profile.username);
  }

  /** Wall and roll changes apply at once, without pressing Save. */
  async function moderate(id: string, patch: Partial<WallEntry> | null) {
    const next = patch ? sortEntries(entries.map((e) => (e.id === id ? { ...e, ...patch } : e))) : entries.filter((e) => e.id !== id);
    if (isLive) {
      const table = supabase().from("wall_entries");
      const { error } = patch ? await table.update(patch).eq("id", id) : await table.delete().eq("id", id);
      if (error) {
        setMessage("That wall change did not go through.");
        return false;
      }
    } else keepDemoInbox(next, roll);
    setBundle((b) => b && { ...b, entries: next });
    return true;
  }

  async function moderatePhoto(photo: RollPhoto, approve: boolean) {
    const next = approve ? roll.map((p) => (p.id === photo.id ? { ...p, is_approved: true, reviewed: true } : p)) : roll.filter((p) => p.id !== photo.id);
    if (isLive) {
      const table = supabase().from("roll_photos");
      const { error } = approve ? await table.update({ is_approved: true, reviewed: true }).eq("id", photo.id) : await table.delete().eq("id", photo.id);
      if (error) return setMessage("That photo change did not go through.");
      if (!approve) await supabase().storage.from("roll").remove([photo.path]);
    } else keepDemoInbox(entries, next);
    setBundle((b) => b && { ...b, roll: next });
  }

  const link = () => pageLink(profile.username);
  const uid = account?.id ?? null;

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(done);
    } catch {
      setMessage(`Copy this: ${text}`);
    }
  }

  async function signOut() {
    await supabase().auth.signOut();
    setMessage("Signed out.");
  }

  const notesForStar = Math.max(0, GOLD_STAR_NOTES - entries.filter((e) => e.is_approved).length);
  const toggleSticker = (id: StickerId) => {
    const on = profile.stickers.includes(id);
    if (!on && profile.stickers.length >= 3) return setMessage("Three stickers is the most. Take one off first.");
    set({ stickers: on ? profile.stickers.filter((s) => s !== id) : [...profile.stickers, id] });
  };

  const waitingNotes = entries.filter((e) => !e.is_approved);
  const waitingPhotos = roll.filter((p) => !p.is_approved);
  const waiting = waitingNotes.length + waitingPhotos.length;
  const steps = [
    { done: photos.length > 0, name: "Add a photo", panel: "panel-photos" },
    { done: !!profile.display_name, name: "Add your name", panel: "panel-about" },
    { done: !!profile.pinned_song?.title, name: "Pin a song", panel: "panel-song" },
    { done: !!profile.question, name: "Ask a question", panel: "panel-question" },
  ];
  const left = steps.filter((s) => !s.done).length;
  const stale = !!profile.question_set_at && Date.now() - Date.parse(profile.question_set_at) > 7 * 86_400_000;

  const approved = entries.filter((e) => e.is_approved);
  const preview: ProfileBundle = {
    quiz: bundle.quiz,
    counts: bundle.counts,
    profile: { ...profile, username: profile.username || "yourname" },
    photos,
    entries: approved.filter((e) => !isAhead(e.opens_at)),
    sealed: approved.filter((e) => isAhead(e.opens_at)).length,
    roll: roll.filter((p) => p.is_approved && !isAhead(p.shows_at)),
    developing: roll.filter((p) => p.is_approved && isAhead(p.shows_at)).length,
  };

  return (
    <main className={`studio show-${view}`}>
      <div className="studio-tabs" role="group" aria-label="View">
        <button type="button" aria-pressed={view === "edit"} onClick={() => show("edit")}>Edit</button>
        <button type="button" aria-pressed={view === "preview"} onClick={() => show("preview")}>Preview</button>
      </div>

      <div className="editor">
        <h1>Your studio</h1>
        {!published && <p className="demo-note">No account needed. Your page is kept on this device as you build it.</p>}
        {profile.suspended && <p className="demo-note">The site has suspended this page, so visitors cannot see it.</p>}
        {published && account && !account.secured && !profile.suspended && (
          justPublished || locking
            ? <SignIn mode="secure" demo={!isLive} onDone={locked} />
            : (
              <div className="lock-teaser">
                <span>Your page is only editable in this browser.</span>
                <button type="button" className="paper-button" onClick={() => setLocking(true)}>Lock it</button>
              </div>
            )
        )}
        {published && account?.secured && <p className="locked">Locked to you{account.email ? `, ${account.email}` : ""}. You can edit it from any phone.</p>}
        {!published && !account?.secured && (
          <button type="button" className="quiet" onClick={() => setReturning(true)}>I already have a page</button>
        )}
        {!isLive && <p className="hint">Demo mode: publishing is pretend, and nothing leaves this device.</p>}

        {existing && (
          <div className="live-card">
            <p><strong>bside.in/{profile.username}</strong> is already online. A newer page is still waiting on this device.</p>
            <div className="save-actions">
              <button type="button" className="stamp-button" onClick={() => publish({ ...existing, profile: { ...existing.profile, id: uid!, username: profile.username } }, uid)}>Publish the newer one</button>
              <button type="button" className="paper-button" onClick={() => { removeItem(PUBLISH_PENDING); clearDraft(); setExisting(null); }}>Keep what is online</button>
            </div>
          </div>
        )}

        {waiting > 0 && (
          <button type="button" className="inbox-note" onClick={() => jump(waitingNotes.length ? "panel-wall" : "panel-roll")}>
            {waiting} {waiting === 1 ? "thing from a friend is" : "things from friends are"} waiting for your yes
          </button>
        )}

        {published && (() => {
          const scores = isLive ? (bundle.scores ?? []) : readScores(profile.username);
          const counts = isLive ? (bundle.counts ?? { visits: 0, planes: 0 }) : readCounts(profile.username);
          const week = weekRecap(entries, scores, counts);
          return (
            <div className="recap" aria-label="Your page so far">
              <div><strong>{week.notes}</strong>notes this week</div>
              <div><strong>{week.players}</strong>quiz tries</div>
              <div><strong>{week.planes}</strong>paper planes</div>
              <div><strong>{week.visits}</strong>visits</div>
            </div>
          );
        })()}

        {left > 0 && (
          <div className="checklist">
            <p>{4 - left} of 4 done</p>
            {steps.filter((s) => !s.done).map((s) => (
              <button key={s.panel} type="button" onClick={() => jump(s.panel)}>{s.name}</button>
            ))}
          </div>
        )}

        {justPublished && !dirty && (
          <div className="live-card">
            <p><strong>bside.in/{profile.username}</strong> is ready. Now get friends on your wall.</p>
            <div className="save-actions">
              <button type="button" className="stamp-button" onClick={() => copy(`Sign my wall: ${link()}`, "Message copied. Paste it to your friends.")}>Copy an invite</button>
              <button type="button" className="paper-button" onClick={() => setStory(true)}>Story card</button>
            </div>
          </div>
        )}

        <Panel id="panel-theme" title="Theme">
          <ThemeSwitcher value={profile.theme} onChange={(theme) => set({ theme })} />
        </Panel>

        <Panel id="panel-photos" title="Photos">
          {photos.length < 3 && (
            <label className="paper-button pick-many">
              Add photos (up to {3 - photos.length})
              <input type="file" accept="image/*" multiple onChange={(e) => { pickMany(e.target.files); e.target.value = ""; }} />
            </label>
          )}
          {([1, 2, 3] as const).map((position) => {
            const photo = photos.find((p) => p.position === position);
            return (
              <div key={position} className="slot">
                <label className="slot-pic">
                  {photo ? <img decoding="sync" src={photo.image_url} alt="" /> : <span>Add</span>}
                  <input type="file" accept="image/*" aria-label={`Photo ${position}`} onChange={(e) => {
                    pick(e.target.files?.[0], (url, taken) =>
                      setPhotos((list) => [...list.filter((p) => p.position !== position), { id: `new-${position}-${Date.now()}`, image_url: url, caption: photo?.caption ?? "", position, taken_on: taken }]));
                    e.target.value = "";
                  }} />
                </label>
                <input className="slot-caption" value={photo?.caption ?? ""} disabled={!photo} maxLength={60} placeholder="handwritten caption" aria-label={`Caption for photo ${position}`}
                  onChange={(e) => setPhotos((list) => list.map((p) => (p.position === position ? { ...p, caption: e.target.value } : p)))} />
                <button type="button" className="quiet" disabled={!photo} onClick={() => setPhotos((list) => list.filter((p) => p.position !== position))}>Remove</button>
              </div>
            );
          })}
          <div className="choice" role="group" aria-label="Photo layout">
            <button type="button" aria-pressed={profile.photo_layout === "polaroid"} onClick={() => set({ photo_layout: "polaroid" })}>Polaroid</button>
            <button type="button" aria-pressed={profile.photo_layout === "film_strip"} onClick={() => set({ photo_layout: "film_strip" })}>Film strip</button>
          </div>
          <label className="check"><input type="checkbox" checked={profile.analog_filter} onChange={(e) => set({ analog_filter: e.target.checked })} /> Warm film filter</label>
          <label className="check"><input type="checkbox" checked={profile.date_stamp} onChange={(e) => set({ date_stamp: e.target.checked })} /> Old camera date on photos</label>
        </Panel>

        <Panel id="panel-about" title="About you">
          <label className="field">Username
            <span className="with-prefix">bside.in/<input value={profile.username} autoCapitalize="none" spellCheck={false} onChange={(e) => set({ username: cleanUsername(e.target.value) })} /></span>
          </label>
          {!published && <p className={`name-check ${nameCheck.kind}`} role="status">{nameCheck.text}</p>}
          <label className="field">Display name
            <input value={profile.display_name} maxLength={40} autoComplete="name" onChange={(e) => set({ display_name: e.target.value })} />
          </label>
          <label className="field">Status line or lyric
            <input value={profile.status_text} maxLength={80} onChange={(e) => set({ status_text: e.target.value })} />
          </label>
          <label className="field">Your time zone
            <select value={profile.timezone} onChange={(e) => set({ timezone: e.target.value })}>
              {allZones(profile.timezone).map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
            </select>
          </label>
          <div className="pair">
            <label className="field">Birthday month
              <select value={profile.birthday.slice(0, 2)} onChange={(e) => set({ birthday: e.target.value ? `${e.target.value}-${profile.birthday.slice(3) || "01"}` : "" })}>
                <option value="">Not shown</option>
                {MONTHS.map((m, i) => <option key={m} value={String(i + 1).padStart(2, "0")}>{m}</option>)}
              </select>
            </label>
            <label className="field">Day
              <select value={profile.birthday.slice(3)} disabled={!profile.birthday} onChange={(e) => set({ birthday: `${profile.birthday.slice(0, 2)}-${e.target.value}` })}>
                {!profile.birthday && <option value="">Pick a month</option>}
                {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0")).map((d) => <option key={d} value={d}>{Number(d)}</option>)}
              </select>
            </label>
          </div>
          <div className="avatar-row">
            {profile.avatar_url && <img decoding="sync" src={profile.avatar_url} alt="Your profile picture" />}
            <label className="paper-button pick-many">
              Profile picture: {profile.avatar_url ? "change" : "add"}
              <input type="file" accept="image/*" onChange={(e) => { pick(e.target.files?.[0], (url) => set({ avatar_url: url })); e.target.value = ""; }} />
            </label>
            {profile.avatar_url && <button type="button" className="quiet" onClick={() => set({ avatar_url: null })}>Remove</button>}
          </div>
        </Panel>

        <Panel id="panel-song" title="Pinned song">
          <SongPicker song={profile.pinned_song} onChange={(pinned_song) => set({ pinned_song })} />
        </Panel>

        <Panel id="panel-now" title="Right now">
          <p className="hint">Change these often. It gives friends a reason to look again.</p>
          {NOW_FIELDS.map((f) => (
            <label key={f.key} className="field">{f.name}
              <input value={profile.right_now?.[f.key] ?? ""} maxLength={60} onChange={(e) => set({ right_now: { ...profile.right_now, [f.key]: e.target.value } })} />
            </label>
          ))}
        </Panel>

        <Panel id="panel-quiz" title="Friendship quiz">
          <QuizEditor quiz={bundle.quiz} onChange={(quiz) => change((b) => ({ ...b, quiz }))} />
          {(bundle.scores?.length ?? 0) > 0 && <p className="hint">{bundle.scores!.length} {bundle.scores!.length === 1 ? "friend has" : "friends have"} played.</p>}
        </Panel>

        <Panel id="panel-question" title="Question of the week">
          {stale && <p className="hint">This one is over a week old. A new question brings friends back.</p>}
          <label className="field">Ask your friends
            <input value={profile.question} maxLength={100} onChange={(e) => ask(e.target.value)} />
          </label>
          <div className="choice wrap">
            {QUESTIONS.filter((q) => q !== profile.question).slice(0, 3).map((q) => (
              <button key={q} type="button" onClick={() => ask(q)}>{q}</button>
            ))}
            <button type="button" onClick={() => {
              const others = QUESTIONS.slice(3).filter((q) => q !== profile.question);
              ask(others[Math.floor(Math.random() * others.length)]);
            }}>Surprise me</button>
          </div>
        </Panel>

        <Panel id="panel-capsule" title="Time capsule">
          <p className="hint">Friends can seal a note that stays shut until the day you pick.</p>
          <label className="field">Opens on
            <input type="date" value={isoToDay(profile.capsule_opens_at)} min={isoToDay(new Date(Date.now() + 86_400_000).toISOString())} onChange={(e) => set({ capsule_opens_at: dayToIso(e.target.value) })} />
          </label>
          <label className="field">Name it
            <input value={profile.capsule_title} maxLength={40} onChange={(e) => set({ capsule_title: e.target.value })} />
          </label>
          {profile.capsule_opens_at && <p className="hint">Notes already sealed keep their own date if you change this.</p>}
        </Panel>

        <Panel id="panel-links" title="Links">
          {LINK_KINDS.map((k) => (
            <label key={k.key} className="field">{k.name}
              <input value={profile.socials[k.key] ?? ""} maxLength={200} inputMode="url" placeholder="https://" onChange={(e) => set({ socials: { ...profile.socials, [k.key]: e.target.value } })} />
            </label>
          ))}
        </Panel>

        <Panel id="panel-stickers" title="Stickers (up to 3)">
          <div className="choice wrap">
            {STICKERS.map((s) => (
              <button key={s.id} type="button" aria-pressed={profile.stickers.includes(s.id)} disabled={s.id === "gold_star" && notesForStar > 0 && !profile.stickers.includes(s.id)} onClick={() => toggleSticker(s.id)}>{s.name}</button>
            ))}
          </div>
          {notesForStar > 0 && <p className="hint">The gold star unlocks when your wall has {GOLD_STAR_NOTES} notes. {notesForStar} to go.</p>}
        </Panel>

        <Panel id="panel-roll" title="Friends' roll">
          <label className="check"><input type="checkbox" checked={profile.roll_enabled} onChange={(e) => set({ roll_enabled: e.target.checked })} /> Let friends add photos</label>
          <p className="hint">Nothing shows until you approve it, and never before the next day.</p>
          {roll.length === 0 && <p className="hint">No friend photos yet.</p>}
          <ul className="moderate grid">
            {[...waitingPhotos, ...roll.filter((p) => p.is_approved)].map((p) => (
              <li key={p.id} className={p.is_approved ? "" : "waiting"}>
                <img decoding="sync" src={p.image_url} alt={p.caption || `Photo from ${p.author_name}`} />
                <span className="signed">{p.author_name}{p.caption && `: ${p.caption}`}</span>
                {p.report_count > 0 && <span className="reported">Reported {p.report_count}×</span>}
                {p.is_approved && isAhead(p.shows_at) && <span className="signed">shows {shortDate(p.shows_at, profile.timezone)}</span>}
                <span className="moderate-actions">
                  {!p.is_approved && <button type="button" onClick={() => moderatePhoto(p, true)}>Approve</button>}
                  <button type="button" onClick={() => (sure === p.id ? moderatePhoto(p, false) : setSure(p.id))}>{sure === p.id ? "Tap again to delete" : "Delete"}</button>
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        {published && account?.secured && (
          <Panel id="panel-badge" title="Verified badge">
            <BadgePanel profile={profile} userId={account.id} />
          </Panel>
        )}

        <Panel id="panel-wall" title="Your wall">
          <label className="check"><input type="checkbox" checked={profile.wall_auto_approve} onChange={(e) => set({ wall_auto_approve: e.target.checked })} /> Show new notes without asking me</label>
          {entries.length === 0 && <p className="hint">Nothing on the wall yet. Share your link to get the first note.</p>}
          {approved.length > 0 && <button type="button" className="paper-button" onClick={() => setPoster(true)}>Save the wall as a picture</button>}
          <ul className="moderate">
            {[...waitingNotes, ...approved].map((e) => {
              const shut = isAhead(e.opens_at);
              const peek = peeking.includes(e.id);
              return (
                <li key={e.id} className={e.is_approved ? "" : "waiting"}>
                  <WallNote entry={e} timeZone={profile.timezone} peek={peek} />
                  {e.report_count > 0 && <span className="reported">Reported {e.report_count}×</span>}
                  <span className="moderate-actions">
                    {shut && !peek && <button type="button" onClick={() => setPeeking((l) => [...l, e.id])}>Peek to check</button>}
                    {!e.is_approved && <button type="button" onClick={() => moderate(e.id, { is_approved: true, reviewed: true })}>Approve</button>}
                    <button type="button" onClick={() => moderate(e.id, { is_pinned: !e.is_pinned })}>{e.is_pinned ? "Unpin" : "Pin"}</button>
                    {e.is_approved && <button type="button" onClick={() => moderate(e.id, { owner_heart: !e.owner_heart })}>{e.owner_heart ? "Loved. Undo" : "Love it"}</button>}
                    <button type="button" onClick={() => (sure === e.id ? moderate(e.id, null) : setSure(e.id))}>{sure === e.id ? "Tap again to delete" : "Delete"}</button>
                  </span>
                  {e.is_approved && (
                    <span className="reply-edit">
                      <input value={replies[e.id] ?? e.owner_reply ?? ""} maxLength={140} placeholder="write back" aria-label={`Reply to ${e.author_name}`}
                        onChange={(event) => setReplies((r) => ({ ...r, [e.id]: event.target.value }))} />
                      <button type="button" className="quiet" onClick={() => {
                        const reply = (replies[e.id] ?? "").trim();
                        if (replies[e.id] === undefined) return;
                        if (hasProfanity(reply)) return setMessage("Keep it kind. Change the wording and try again.");
                        moderate(e.id, { owner_reply: reply }).then((done) => done && setMessage(reply ? "Reply added under the note." : "Reply removed."));
                      }}>Reply</button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>

        {published && (
          <Panel id="panel-invite" title="Invite friends">
            <Invites link={link()} quiz={!!cleanQuiz(bundle.quiz)} onCopy={(text) => copy(text, "Message copied. Paste it to your friends.")} />
          </Panel>
        )}

        {published && uid && (
          <Panel id="panel-data" title="Your data">
            <PageTools bundle={bundle} userId={uid} onDeleted={() => {
              open(fresh(blankProfile(isLive ? uid : DEMO_ID, "", zone())), false);
              setJustPublished(false);
              setMessage("Your page was deleted.");
              window.scrollTo(0, 0);
            }} />
          </Panel>
        )}

        <div className="save-bar">
          <div className="save-line">
            <p className="form-note" role="status">{message || (published ? (dirty ? "You have changes to publish." : "") : "Kept on this device.")}</p>
            {published && !dirty && <a className="text-link" href={`/${profile.username}`}>Open page</a>}
            {isLive && account?.secured && <button type="button" className="quiet" onClick={signOut}>Sign out</button>}
          </div>
          <div className="save-actions">
            <button type="button" className="stamp-button primary" disabled={saving || (published && !dirty)} onClick={() => publish(bundle!, uid)}>
              {saving ? "Saving" : !published ? "Publish" : dirty ? "Save page" : "Saved"}
            </button>
            <button type="button" className="paper-button" onClick={() => setStory(true)}>Story card</button>
            {published && <button type="button" className="paper-button" onClick={() => copy(link(), "Link copied.")}>Copy link</button>}
          </div>
        </div>
      </div>

      <div className="preview" aria-label="Live preview">
        <div className="preview-frame">
          <p className="preview-tag">This is how it looks. To change it, use Edit.</p>
          <Sheet key={profile.theme} theme={profile.theme}>
            <ProfileView bundle={preview} keep={false} />
          </Sheet>
        </div>
      </div>

      {poster && (
        <ShareModal title="Your wall as a picture" username={preview.profile.username} draw={(c) => drawWallPoster(c, preview.profile, approved)} onClose={() => setPoster(false)} />
      )}

      {story && (
        <ShareModal title="Your story card" username={preview.profile.username} draw={(c) => drawStoryCard(c, preview.profile, photos)} onClose={() => setStory(false)} />
      )}
    </main>
  );
}
