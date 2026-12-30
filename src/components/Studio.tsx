"use client";

import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { LINK_KINDS } from "./Links";
import { ProfileView } from "./ProfileView";
import { ShareModal } from "./ShareModal";
import { Sheet } from "./Sheet";
import { BadgePanel } from "./BadgePanel";
import { Invites } from "./Invites";
import { PageTools } from "./PageTools";
import { SignIn } from "./SignIn";
import { SongPicker } from "./SongPicker";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { Fold, FriendsTab } from "./studio/FriendsTab";
import { PhotoEditor } from "./studio/PhotoEditor";
import {
  blankProfile, clearDemoInbox, clearDraft, isUsernameFree, loadOwn, publishPage, readDemoRoll, readDemoWall, readDraft,
  readPublished, sortEntries, writeDraft, writePublished,
} from "@/lib/data";
import { freshAccount, quietOwnerId, returnedProblem, toAccount, type Account } from "@/lib/auth";
import { isAhead, isoToDay } from "@/lib/dates";
import { cannotKeep, getItem, ready, removeItem, setItem } from "@/lib/device";
import { blobToDataUrl, compressPhoto } from "@/lib/image";
import { readCounts, readScores, weekRecap } from "@/lib/extras";
import { drawStoryCard, drawWallPoster } from "@/lib/storyCard";
import { isLive, supabase } from "@/lib/supabase";
import { pageLink } from "@/lib/site";
import { cleanQuiz } from "@/lib/quiz";
import { cleanUsername, usernameProblem } from "@/lib/username";
import { GOLD_STAR_NOTES, MAX_PHOTOS, NOW_FIELDS, STICKERS, type Photo, type Profile, type ProfileBundle, type RollPhoto, type StickerId, type WallEntry } from "@/lib/types";

const DEMO_ID = "demo-owner";
/** Before publishing, the page has no account yet. */
const DEVICE_ID = "on-this-device";
const PUBLISH_PENDING = "bside:publish";
const DEMO_SECURED = "bside:demo:secured";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type Tab = "photos" | "about" | "look" | "song" | "friends" | "more";
const TABS: { id: Tab; name: string }[] = [
  { id: "photos", name: "Photos" },
  { id: "about", name: "About" },
  { id: "look", name: "Look" },
  { id: "song", name: "Song" },
  { id: "friends", name: "Friends" },
  { id: "more", name: "More" },
];
/** The part of the page each tab changes, so the small preview can show it. */
const SHOWS: Record<Tab, string> = { photos: ".collage", about: ".who", look: "", song: ".song-wrap", friends: ".question, .wall", more: "" };

/** The page as visitors will see it. Memoised so typing stays quick. */
const Live = memo(function Live({ bundle }: { bundle: ProfileBundle }) {
  return (
    <Sheet key={bundle.profile.theme} theme={bundle.profile.theme}>
      <ProfileView bundle={bundle} keep={false} />
    </Sheet>
  );
});

function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.("(min-width: 900px)");
    if (!query) return;
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return wide;
}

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

export function Studio() {
  const [bundle, setBundle] = useState<ProfileBundle | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [published, setPublished] = useState(false);
  const [returning, setReturning] = useState(false);
  const [existing, setExisting] = useState<ProfileBundle | null>(null);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [tab, setTab] = useState<Tab>("photos");
  const [adding, setAdding] = useState(false);
  const mini = useRef<HTMLDivElement>(null);
  const wide = useWide();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [justPublished, setJustPublished] = useState(false);
  const [story, setStory] = useState(false);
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
      jump("about");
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
      if (/username|name is reserved/i.test(why)) jump("about");
      setMessage(why);
    } finally {
      publishing.current = false;
      setSaving(false);
    }
  }

  function jump(next: Tab) {
    setTab(next);
    setView("edit");
    window.scrollTo({ top: 0 });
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

  const preview = useMemo<ProfileBundle | null>(() => {
    if (!bundle) return null;
    const { profile, photos, entries, roll } = bundle;
    const approved = entries.filter((e) => e.is_approved);
    return {
      quiz: bundle.quiz,
      counts: bundle.counts,
      profile: { ...profile, username: profile.username || "yourname" },
      photos,
      entries: approved.filter((e) => !isAhead(e.opens_at)),
      sealed: approved.filter((e) => isAhead(e.opens_at)).length,
      roll: roll.filter((p) => p.is_approved && !isAhead(p.shows_at)),
      developing: roll.filter((p) => p.is_approved && isAhead(p.shows_at)).length,
    };
  }, [bundle]);
  const later = useDeferredValue(preview);

  // Bring the part being edited into the small preview.
  useEffect(() => {
    const box = mini.current;
    if (!box) return;
    const id = window.setTimeout(() => {
      const part = SHOWS[tab] ? box.querySelector(SHOWS[tab]) : null;
      const top = part ? box.scrollTop + part.getBoundingClientRect().top - box.getBoundingClientRect().top - 8 : 0;
      box.scrollTo?.({ top: Math.max(0, top), behavior: "smooth" });
    }, 60);
    return () => window.clearTimeout(id);
  }, [tab, view, later?.profile.theme, later?.photos.length, later?.profile.photo_layout]);

  if (!bundle || !preview || !later) return <main className="studio-plain"><p className="loading" role="status">{message || "Opening your scrapbook"}</p></main>;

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
  // Places are always 1, 2, 3 and so on, in the order shown.
  const setPhotos = (next: (list: Photo[]) => Photo[]) =>
    change((b) => ({ ...b, photos: next(b.photos).map((p, i) => ({ ...p, position: i + 1 })) }));

  /** Shrinks one photo and hands it on. Returns why it failed, or "". */
  async function pick(file: File | undefined, use: (url: string, taken: string | null) => void) {
    if (!file) return "";
    setMessage("Shrinking your photo");
    try {
      const taken = file.lastModified ? isoToDay(new Date(file.lastModified).toISOString()) : null;
      use(await blobToDataUrl(await compressPhoto(file)), taken);
      setMessage("Photo added.");
      return "";
    } catch (err) {
      const why = err instanceof Error ? err.message : "That photo could not be read.";
      setMessage(why);
      return why;
    }
  }

  const newId = () => `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  async function addPhotos(files: FileList | null) {
    const chosen = Array.from(files ?? []);
    const room = MAX_PHOTOS - photos.length;
    if (!chosen.length) return;
    setAdding(true);
    let failed = "";
    for (const file of chosen.slice(0, room)) {
      await pick(file, (url, taken) => setPhotos((list) => (list.length >= MAX_PHOTOS ? list : [...list, { id: newId(), image_url: url, caption: "", position: 0, taken_on: taken }])))
        .then((why) => { failed = why || failed; });
    }
    setAdding(false);
    if (failed) setMessage(failed);
    else if (chosen.length > room) setMessage(`A page holds ${MAX_PHOTOS} photos, so only ${room} were added.`);
    else setMessage("");
  }

  const replacePhoto = (file: File | undefined, id: string) =>
    pick(file, (url, taken) => setPhotos((list) => list.map((p) => (p.id === id ? { ...p, id: newId(), image_url: url, taken_on: taken } : p))));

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

  const waiting = entries.filter((e) => !e.is_approved).length + roll.filter((p) => !p.is_approved).length;
  const approved = entries.filter((e) => e.is_approved);
  const status = message || (published ? (dirty ? "You have changes to save." : "") : "Kept on this phone until you publish.");

  const stats = () => {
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
  };

  return (
    <main className="maker">
      {view === "preview" && !wide && (
        <div className="full-preview">
          <button type="button" className="stamp-button back-to-edit" onClick={() => show("edit")}>Back to editing</button>
          <div className="preview" aria-label="Full preview">
            <Live bundle={later} />
          </div>
        </div>
      )}

      <div className="maker-edit" hidden={view === "preview" && !wide}>
        <div className="dock">
          <header className="dock-bar">
            <a className="wordmark" href="/">bside</a>
            <span className="dock-name">{profile.username ? `@${profile.username}` : "your page"}</span>
            {published && !dirty
              ? <a className="dock-link" href={`/${profile.username}`}>View page</a>
              : <span className="dock-link quiet-link">{published ? "Unsaved" : "Draft"}</span>}
          </header>
          {!wide && (
            <button type="button" className="mini-wrap" onClick={() => show("preview")} aria-label="See the full page">
              <div className="mini" ref={mini}>
                <div className="mini-page" inert>
                  <Live bundle={later} />
                </div>
              </div>
              <span className="mini-tag">Full view</span>
            </button>
          )}
          <nav className="tabs" aria-label="What to edit">
            {TABS.map((t) => (
              <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
                {t.name}
                {t.id === "friends" && waiting > 0 && <span className="badge" aria-label={`${waiting} waiting`}>{waiting}</span>}
              </button>
            ))}
          </nav>
        </div>

        <div className="sheetbody">
          {profile.suspended && <p className="demo-note">The site has suspended this page, so visitors cannot see it.</p>}
          {!isLive && <p className="hint">Demo mode: publishing is pretend, and nothing leaves this device.</p>}

          {existing && (
            <div className="live-card">
              <p><strong>bside.in/{profile.username}</strong> is already online. A newer page is still waiting on this phone.</p>
              <div className="save-actions">
                <button type="button" className="stamp-button" onClick={() => publish({ ...existing, profile: { ...existing.profile, id: uid!, username: profile.username } }, uid)}>Publish the newer one</button>
                <button type="button" className="paper-button" onClick={() => { removeItem(PUBLISH_PENDING); clearDraft(); setExisting(null); }}>Keep what is online</button>
              </div>
            </div>
          )}

          {justPublished && !dirty && (
            <div className="live-card">
              <p><strong>bside.in/{profile.username}</strong> is live. Now get friends on your wall.</p>
              <div className="save-actions">
                <button type="button" className="stamp-button" onClick={() => copy(`Sign my wall: ${link()}`, "Message copied. Paste it to your friends.")}>Copy an invite</button>
                <button type="button" className="paper-button" onClick={() => setStory(true)}>Story card</button>
                {!account?.secured && <button type="button" className="paper-button" onClick={() => jump("more")}>Keep it with an email</button>}
              </div>
            </div>
          )}

          {tab === "photos" && (
            <PhotoEditor photos={photos} profile={profile} busy={adding} set={set} change={setPhotos} add={addPhotos} replace={replacePhoto} />
          )}

          {tab === "about" && (
            <>
              <section className="panel">
                <h2>About you</h2>
                <div className="avatar-row">
                  {profile.avatar_url && <img decoding="async" src={profile.avatar_url} alt="Your profile picture" />}
                  <label className="paper-button pick-many">
                    Profile picture: {profile.avatar_url ? "change" : "add"}
                    <input type="file" accept="image/*" onChange={(e) => { pick(e.target.files?.[0], (url) => set({ avatar_url: url })); e.target.value = ""; }} />
                  </label>
                  {profile.avatar_url && <button type="button" className="quiet" onClick={() => set({ avatar_url: null })}>Remove</button>}
                </div>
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
              </section>
              <Fold title="Right now" note="Reading, watching">
                {NOW_FIELDS.map((f) => (
                  <label key={f.key} className="field">{f.name}
                    <input value={profile.right_now?.[f.key] ?? ""} maxLength={60} onChange={(e) => set({ right_now: { ...profile.right_now, [f.key]: e.target.value } })} />
                  </label>
                ))}
              </Fold>
              <Fold title="Links" note={String(Object.values(profile.socials).filter(Boolean).length || "Add")}>
                {LINK_KINDS.map((k) => (
                  <label key={k.key} className="field">{k.name}
                    <input value={profile.socials[k.key] ?? ""} maxLength={200} inputMode="url" placeholder="https://" onChange={(e) => set({ socials: { ...profile.socials, [k.key]: e.target.value } })} />
                  </label>
                ))}
              </Fold>
              <Fold title="Birthday and time zone">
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
                <label className="field">Your time zone
                  <select value={profile.timezone} onChange={(e) => set({ timezone: e.target.value })}>
                    {allZones(profile.timezone).map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
                  </select>
                </label>
              </Fold>
            </>
          )}

          {tab === "look" && (
            <>
              <section className="panel">
                <h2>Theme</h2>
                <ThemeSwitcher value={profile.theme} onChange={(theme) => set({ theme })} />
              </section>
              <section className="panel">
                <h2>Stickers</h2>
                <div className="chips">
                  {STICKERS.map((s) => (
                    <button key={s.id} type="button" aria-pressed={profile.stickers.includes(s.id)} disabled={s.id === "gold_star" && notesForStar > 0 && !profile.stickers.includes(s.id)} onClick={() => toggleSticker(s.id)}>{s.name}</button>
                  ))}
                </div>
                <p className="hint">Up to three.{notesForStar > 0 && ` The gold star opens at ${GOLD_STAR_NOTES} wall notes.`}</p>
              </section>
            </>
          )}

          {tab === "song" && (
            <section className="panel">
              <h2>Pinned song</h2>
              <SongPicker song={profile.pinned_song} onChange={(pinned_song) => set({ pinned_song })} />
            </section>
          )}

          {tab === "friends" && (
            <FriendsTab bundle={bundle} set={set} setQuiz={(quiz) => change((b) => ({ ...b, quiz }))}
              moderate={moderate} moderatePhoto={moderatePhoto} say={setMessage} poster={() => setPoster(true)} />
          )}

          {tab === "more" && (
            <>
              {published && account && !account.secured && !profile.suspended && <SignIn mode="secure" demo={!isLive} onDone={locked} />}
              {account?.secured && (
                <section className="panel">
                  <h2>Your account</h2>
                  <p className="locked">Locked to you{account.email ? `, ${account.email}` : ""}. You can edit it from any phone.</p>
                  {isLive && <button type="button" className="quiet" onClick={signOut}>Sign out</button>}
                </section>
              )}
              {!published && !account?.secured && (
                <section className="panel">
                  <h2>Your account</h2>
                  <p className="hint">You do not need one to publish. You can add your email after.</p>
                  <button type="button" className="paper-button" onClick={() => setReturning(true)}>I already have a page</button>
                </section>
              )}
              {published && (
                <section className="panel">
                  <h2>Invite friends</h2>
                  {stats()}
                  <div className="save-actions">
                    <button type="button" className="paper-button" onClick={() => copy(link(), "Link copied.")}>Copy link</button>
                    <button type="button" className="paper-button" onClick={() => setStory(true)}>Story card</button>
                  </div>
                  <Invites link={link()} quiz={!!cleanQuiz(bundle.quiz)} onCopy={(text) => copy(text, "Message copied. Paste it to your friends.")} />
                </section>
              )}
              {published && account?.secured && (
                <Fold title="Verified badge">
                  <BadgePanel profile={profile} userId={account.id} />
                </Fold>
              )}
              {published && uid && (
                <Fold title="Your data">
                  <PageTools bundle={bundle} userId={uid} onDeleted={() => {
                    open(fresh(blankProfile(isLive ? uid : DEMO_ID, "", zone())), false);
                    setJustPublished(false);
                    setTab("photos");
                    setMessage("Your page was deleted.");
                    window.scrollTo(0, 0);
                  }} />
                </Fold>
              )}
            </>
          )}
        </div>

        <div className="publish-bar">
          {status && <p className="form-note" role="status">{status}</p>}
          <div className="publish-row">
            <button type="button" className="stamp-button primary" disabled={saving || adding || (published && !dirty)} onClick={() => publish(bundle!, uid)}>
              {saving ? "Saving" : !published ? "Publish my page" : dirty ? "Save changes" : "All saved"}
            </button>
            {published && !dirty && <button type="button" className="paper-button" onClick={() => copy(link(), "Link copied.")}>Copy link</button>}
          </div>
        </div>
      </div>

      {wide && (
        <div className="preview side" aria-label="Live preview">
          <div className="preview-frame">
            <Live bundle={later} />
          </div>
        </div>
      )}

      {poster && (
        <ShareModal title="Your wall as a picture" username={preview.profile.username} draw={(c) => drawWallPoster(c, preview.profile, approved)} onClose={() => setPoster(false)} />
      )}

      {story && (
        <ShareModal title="Your story card" username={preview.profile.username} draw={(c) => drawStoryCard(c, preview.profile, photos)} onClose={() => setStory(false)} />
      )}
    </main>
  );
}
