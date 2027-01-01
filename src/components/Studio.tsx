"use client";

import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { ProfileView } from "./ProfileView";
import { Check, ChevronDown, Ellipsis, Image as ImageIcon, CircleHelp, Link2, MessageCircle, Music2, Sparkles, User } from "lucide-react";
import { ShareModal } from "./ShareModal";
import { PreviewFrame } from "./PreviewFrame";
import { Sheet, Stage } from "./Sheet";
import { BadgePanel } from "./BadgePanel";
import { PixelIcon } from "./PixelIcon";
import { Invites } from "./Invites";
import { PageTools } from "./PageTools";
import { AccountForm, type AccountMode } from "./AccountForm";
import { SongPicker } from "./SongPicker";
import { QuizEditor } from "./QuizEditor";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { Fold, FriendsTab } from "./studio/FriendsTab";
import { PhotoEditor } from "./studio/PhotoEditor";
import { LinksEditor } from "./studio/LinksEditor";
import { pageLinks } from "@/lib/links";
import {
  blankProfile, clearDemoInbox, clearDraft, isUsernameFree, loadOwn, publishPage, readDemoRoll, readDemoWall, readDraft,
  readPublished, sortEntries, writeDraft, writePublished,
} from "@/lib/data";
import { freshAccount, quietOwnerId, returnedProblem, toAccount, type Account } from "@/lib/auth";
import { isAhead, isoToDay } from "@/lib/dates";
import { cannotKeep, getItem, ready, removeItem, setItem } from "@/lib/device";
import { blobToDataUrl, compressPhoto } from "@/lib/image";
import { readCounts, readScores, weekRecap } from "@/lib/extras";
import { drawQuizCard, drawStoryCard, drawWallPoster } from "@/lib/storyCard";
import { isLive, supabase } from "@/lib/supabase";
import { pageLink, whatsapp } from "@/lib/site";
import { cleanQuiz } from "@/lib/quiz";
import { cleanUsername, usernameProblem } from "@/lib/username";
import { GOLD_STAR_NOTES, MAX_PHOTOS, NOW_FIELDS, STICKERS, THEMES, type Photo, type Profile, type ProfileBundle, type RollPhoto, type StickerId, type WallEntry } from "@/lib/types";

const DEMO_ID = "demo-owner";
/** Before publishing, the page has no account yet. */
const DEVICE_ID = "on-this-device";
const PUBLISH_PENDING = "bside:publish";
const DEMO_SECURED = "bside:demo:secured";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type Tab = "links" | "photos" | "about" | "look" | "song" | "quiz" | "friends" | "more";
const TABS: { id: Tab; name: string }[] = [
  { id: "about", name: "About you" },
  { id: "links", name: "Links" },
  { id: "photos", name: "Photos" },
  { id: "song", name: "Song" },
  { id: "look", name: "Look" },
  { id: "quiz", name: "Friend quiz" },
  { id: "friends", name: "Friends" },
  { id: "more", name: "Account and sharing" },
];
const ICONS = { about: User, links: Link2, photos: ImageIcon, song: Music2, look: Sparkles, quiz: CircleHelp, friends: MessageCircle, more: Ellipsis };
const TabIcon = ({ tab }: { tab: Tab }) => {
  const Icon = ICONS[tab];
  return <Icon size={20} strokeWidth={1.9} aria-hidden="true" />;
};
/** Someone making their first page goes through these in order. */
const NEXT: Partial<Record<Tab, Tab>> = { about: "links", links: "photos", photos: "song", song: "look" };

/** The part of the page each tab changes, so the preview can show it. */
const SHOWS: Record<Tab, string | null> = { photos: ".collage", about: ".who", links: ".links-part", look: "", song: ".song-wrap", quiz: ".quiz", friends: ".question, .wall", more: null };
/** And the other way round: the tab that edits the part someone taps in the preview. */
const PARTS: readonly (readonly [string, Tab])[] = [
  [".who", "about"], [".collage", "photos"], [".song-wrap", "song"], [".right-now", "about"], [".links-part", "links"],
  [".question", "friends"], [".capsule", "friends"], [".quiz", "quiz"], [".wall", "friends"], [".slot-part .roll", "friends"],
];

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
  const [form, setForm] = useState<AccountMode>("signup");
  const [existing, setExisting] = useState<ProfileBundle | null>(null);
  const [view, setView] = useState<"edit" | "preview">("edit");
  /* The one section that is open. A page that is already online starts with all of them shut. */
  const [tab, setTab] = useState<Tab | null>("about");
  const pager = useRef<HTMLDivElement>(null);
  const editPane = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  /* Set when someone opens a section, so it is scrolled to once it is on screen. */
  const reveal = useRef<Tab | null>(null);
  const [adding, setAdding] = useState(false);
  const [device, setDevice] = useState<"phone" | "computer">("phone");
  const wide = useWide();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [justPublished, setJustPublished] = useState(false);
  const [story, setStory] = useState(false);
  const [quizStory, setQuizStory] = useState(false);
  const [poster, setPoster] = useState(false);
  const [nameCheck, setNameCheck] = useState<{ kind: "" | "free" | "no"; text: string }>({ kind: "", text: "" });
  const wanted = published ? "" : (bundle?.profile.username ?? "");
  // True while Publish is making the account, so the sign-in event does not reload the page under it.
  const publishing = useRef(false);

  const open = (next: ProfileBundle, isPublished: boolean) => {
    setBundle(next);
    setPublished(isPublished);
    setDirty(false);
    if (isPublished) setTab(null);
  };

  /** This browser has an account: show its page. */
  async function arrive(user: { id: string; is_anonymous?: boolean; email?: string | null }) {
    const who = await freshAccount(user);
    setAccount(who);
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
        if (!stale) setNameCheck(free ? { kind: "free", text: `mybside.in/${wanted} is free` } : { kind: "no", text: `mybside.in/${wanted} is taken` });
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
        show("edit");
        toTop();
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

  /** Phones scroll inside the Edit side; wide screens scroll the window. */
  function toTop() {
    editPane.current?.scrollTo({ top: 0 });
    window.scrollTo(0, 0);
  }

  /** Slides to Edit or Preview. On a wide screen the preview takes the whole window. */
  function show(next: "edit" | "preview") {
    const box = pager.current;
    if (box && box.scrollWidth > box.clientWidth + 1) {
      box.scrollTo({ left: next === "preview" ? box.clientWidth : 0, behavior: "smooth" });
    } else {
      setView(next);
      if (next === "preview") window.scrollTo(0, 0);
    }
  }

  /** Follows a finger swiping between the two sides. */
  const slid = () => {
    const box = pager.current;
    if (!box || !box.clientWidth) return;
    const at = box.scrollLeft / box.clientWidth;
    if (ink.current) ink.current.style.translate = `${at * 100}% 0`;
    const now = at > 0.5 ? "preview" : "edit";
    if (now !== view) {
      setView(now);
      // Put the keyboard away when leaving the form.
      if (now === "preview") (document.activeElement as HTMLElement | null)?.blur?.();
    }
  };

  function jump(next: Tab) {
    reveal.current = next;
    setTab(next);
    show("edit");
    // Already open: nothing re-renders, so go there now.
    if (next === tab) bringUp(next);
  }

  function bringUp(id: Tab) {
    reveal.current = null;
    const section = document.getElementById(`sec-${id}`);
    const pane = editPane.current;
    if (!section) return;
    if (pane && getComputedStyle(pane).overflowY === "auto") {
      pane.scrollTo({ top: section.offsetTop - 8, behavior: "smooth" });
    } else {
      window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - 8, behavior: "smooth" });
    }
  }

  const toggle = (id: Tab) => {
    reveal.current = tab === id ? null : id;
    setTab(tab === id ? null : id);
  };

  const locked = (email: string) => {
    if (isLive) {
      // The sign-in event brings the new details; show the change at once too.
      setAccount((a) => a && { ...a, secured: true, email });
    } else {
      setItem(DEMO_SECURED, "yes");
      setAccount({ id: DEMO_ID, secured: true, email });
    }
    setMessage("Signed in. Your page is yours.");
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

  useEffect(() => {
    if (reveal.current && reveal.current === tab) bringUp(tab);
  }, [tab]);

  if (!bundle || !preview || !later) return <main className="studio-plain maker-loading"><p className="loading" role="status">{message || "Opening your page"}</p></main>;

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

  // Changes that move things about, so the preview looks for the edited part again.
  const shape = `${later.profile.links.length} ${later.profile.theme} ${later.photos.length} ${later.profile.photo_layout} ${later.profile.pinned_song?.url ?? ""}`;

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

  const quizReady = cleanQuiz(bundle.quiz);
  const quizLink = () => `${link()}/quiz`;
  const quizMessage = () => `How well do you know me? Take my quiz: ${quizLink()}`;
  const named = profile.display_name || (profile.username && `@${profile.username}`);
  const linkCount = pageLinks(profile).length;
  const look = THEMES.find((t) => t.id === profile.theme)?.name ?? "";
  /** What each shut section holds, so nothing has to be opened to find out. */
  const rows: Record<Tab, { says: string; done?: boolean }> = {
    about: { says: named || "Add your name and username", done: !!profile.username && !!profile.display_name },
    links: { says: linkCount ? `${linkCount} ${linkCount === 1 ? "link" : "links"}` : "No links yet", done: linkCount > 0 },
    photos: { says: photos.length ? `${photos.length} ${photos.length === 1 ? "photo" : "photos"}` : "No photos yet", done: photos.length > 0 },
    song: { says: profile.pinned_song?.title || "No song yet", done: !!profile.pinned_song },
    look: { says: look },
    quiz: {
      says: quizReady ? `${quizReady.questions.length} ${quizReady.questions.length === 1 ? "question" : "questions"} ready` : bundle.quiz?.questions.length ? "Tap your answers to finish it" : "How well do friends know you?",
      done: !!quizReady,
    },
    friends: { says: waiting ? `${waiting} waiting for your yes` : "Notes and your question" },
    more: { says: account?.secured ? "Signed in" : "Sign up so you keep your page" },
  };

  const inside = (id: Tab) => (
    <>
      {id === "links" && <LinksEditor profile={profile} taps={bundle.taps} live={published} set={set} />}

      {id === "photos" && (
        <PhotoEditor photos={photos} profile={profile} busy={adding} set={set} change={setPhotos} add={addPhotos} replace={replacePhoto} />
      )}

      {id === "about" && (
        <>
          <section className="panel">
            <div className="avatar-row">
              {profile.avatar_url && <img decoding="async" src={profile.avatar_url} alt="Your profile picture" />}
              <label className="paper-button pick-many">
                Profile picture: {profile.avatar_url ? "change" : "add"}
                <input type="file" accept="image/*" onChange={(e) => { pick(e.target.files?.[0], (url) => set({ avatar_url: url })); e.target.value = ""; }} />
              </label>
              {profile.avatar_url && <button type="button" className="quiet" onClick={() => set({ avatar_url: null })}>Remove</button>}
            </div>
            <label className="field">Username
              <span className="with-prefix">mybside.in/<input value={profile.username} autoCapitalize="none" spellCheck={false} onChange={(e) => set({ username: cleanUsername(e.target.value) })} /></span>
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

      {id === "look" && (
        <>
          <section className="panel">
            <ThemeSwitcher value={profile.theme} onChange={(theme) => set({ theme })} />
          </section>
          {profile.theme !== "y2k_daisy" && (
            <section className="panel">
              <h2>Stickers</h2>
              <div className="chips">
                {STICKERS.map((s) => (
                  <button key={s.id} type="button" aria-pressed={profile.stickers.includes(s.id)} disabled={s.id === "gold_star" && notesForStar > 0 && !profile.stickers.includes(s.id)} onClick={() => toggleSticker(s.id)}>{s.name}</button>
                ))}
              </div>
              <p className="hint">Up to three.{notesForStar > 0 && ` The gold star opens at ${GOLD_STAR_NOTES} wall notes.`}</p>
            </section>
          )}
        </>
      )}

      {id === "song" && (
        <section className="panel">
          <SongPicker song={profile.pinned_song} onChange={(pinned_song) => set({ pinned_song })} />
        </section>
      )}

      {id === "quiz" && (
        <>
          <section className="panel">
            <QuizEditor quiz={bundle.quiz} onChange={(quiz) => change((b) => ({ ...b, quiz }))} />
          </section>
          {(bundle.scores?.length ?? 0) > 0 && (
            <section className="panel">
              <h2>Who knows you best</h2>
              <p className="hint">{bundle.scores!.length} {bundle.scores!.length === 1 ? "friend has" : "friends have"} played.</p>
              <ol className="who-knows">
                {[...bundle.scores!].sort((a, b) => b.score - a.score).slice(0, 10).map((row, i) => (
                  <li key={`${row.player}-${i}`}><span>{i + 1}. {row.player}</span><strong>{row.score}/{row.total}</strong></li>
                ))}
              </ol>
            </section>
          )}
          {quizReady && (published ? (
            <section className="panel">
              <h2>Send it to friends</h2>
              <p className="hint">{dirty ? "Press Save changes first, then send it." : "Post the card in your Story with the link, or send it on WhatsApp."}</p>
              {!dirty && (
                <div className="save-actions">
                  <button type="button" className="stamp-button" onClick={() => setQuizStory(true)}>Story card</button>
                  <button type="button" className="paper-button" onClick={() => copy(quizLink(), "Quiz link copied.")}>Copy quiz link</button>
                  <a className="paper-button" href={whatsapp(quizMessage())} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                </div>
              )}
            </section>
          ) : <p className="hint">Publish your page to get your quiz link.</p>)}
        </>
      )}
      {id === "friends" && (
        <FriendsTab bundle={bundle} set={set}
          moderate={moderate} moderatePhoto={moderatePhoto} say={setMessage} poster={() => setPoster(true)} />
      )}

      {id === "more" && (
        <>
          {account?.secured ? (
            <section className="panel">
              <h2>Your account</h2>
              <p className="locked">Signed in{account.email ? ` as ${account.email}` : ""}. You can edit your page from any phone.</p>
              <a className="quiet" href="/signup">Password and account</a>
              {isLive && <button type="button" className="quiet" onClick={signOut}>Sign out</button>}
            </section>
          ) : !profile.suspended && (
            <section className="panel">
              <AccountForm mode={form} demo={!isLive} onSwitch={setForm} onDone={locked} />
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
                setTab("about");
                setMessage("Your page was deleted.");
                toTop();
              }} />
            </Fold>
          )}
        </>
      )}

      {!published && NEXT[id] && (
        <button type="button" className="paper-button next-step" onClick={() => jump(NEXT[id]!)}>
          Next: {TABS.find((t) => t.id === NEXT[id])!.name.toLowerCase()}
        </button>
      )}
    </>
  );

  return (
    <main className={`maker ${wide ? "wide" : "phone"}`}>
      {wide && view === "preview" && (
        <div className="full-preview">
          <button type="button" className="stamp-button back-to-edit" onClick={() => show("edit")}>Back to editing</button>
          {/* The page exactly as visitors get it, to try out. */}
          <Stage as="div" theme={later.profile.theme}>
            <ProfileView bundle={later} keep={false} folded />
          </Stage>
        </div>
      )}

      <div className="maker-edit" hidden={wide && view === "preview"}>
        <header className="dock">
          <div className="dock-bar">
            <a className="wordmark" href="/"><PixelIcon name="logo" />bside</a>
            <span className="dock-name">{profile.username ? `@${profile.username}` : "your page"}</span>
            {published && !dirty
              ? <a className="dock-link" href={`/${profile.username}`}>View live</a>
              : <span className="dock-link quiet-link">{published ? "Unsaved" : "Draft"}</span>}
          </div>
          {!wide && (
            <div className="view-tabs" role="group" aria-label="Edit or preview">
              <button type="button" aria-pressed={view === "edit"} onClick={() => show("edit")}>Edit</button>
              <button type="button" aria-pressed={view === "preview"} onClick={() => show("preview")}>Preview</button>
              <span ref={ink} className="view-ink" aria-hidden="true" />
            </div>
          )}
        </header>

        <div className="pager" ref={pager} onScroll={slid}>
          <div className="pane edit-pane" ref={editPane}>
            <div className="sheetbody">
              {profile.suspended && <p className="demo-note">The site has suspended this page, so visitors cannot see it.</p>}
              {!isLive && <p className="hint">Demo mode: publishing is pretend, and nothing leaves this device.</p>}

              {existing && (
                <div className="live-card">
                  <p><strong>mybside.in/{profile.username}</strong> is already online. A newer page is still waiting on this phone.</p>
                  <div className="save-actions">
                    <button type="button" className="stamp-button" onClick={() => publish({ ...existing, profile: { ...existing.profile, id: uid!, username: profile.username } }, uid)}>Publish the newer one</button>
                    <button type="button" className="paper-button" onClick={() => { removeItem(PUBLISH_PENDING); clearDraft(); setExisting(null); }}>Keep what is online</button>
                  </div>
                </div>
              )}

              {justPublished && !dirty && (
                <div className="live-card">
                  <p><strong>mybside.in/{profile.username}</strong> is live. Share it with your friends.</p>
                  <div className="save-actions">
                    {quizReady
                      ? <button type="button" className="stamp-button" onClick={() => setQuizStory(true)}>Share my quiz</button>
                      : <button type="button" className="stamp-button" onClick={() => jump("quiz")}>Add a friend quiz</button>}
                    <button type="button" className="paper-button" onClick={() => copy(`Leave me a note on my page: ${link()}`, "Message copied. Paste it to your friends.")}>Copy an invite</button>
                    <button type="button" className="paper-button" onClick={() => setStory(true)}>Story card</button>
                    {!account?.secured && <button type="button" className="paper-button" onClick={() => jump("more")}>Sign up to keep it</button>}
                  </div>
                </div>
              )}

              <div className="secs">
                {TABS.map((t) => (
                  <section key={t.id} id={`sec-${t.id}`} className="sec" data-open={tab === t.id || undefined}>
                    <h2>
                      <button type="button" className="sec-head" aria-expanded={tab === t.id} onClick={() => toggle(t.id)}>
                        <span className="sec-icon"><TabIcon tab={t.id} /></span>
                        <span className="sec-words"><strong>{t.name}</strong><span>{rows[t.id].says}</span></span>
                        {t.id === "friends" && waiting > 0 && <span className="badge" aria-label={`${waiting} waiting`}>{waiting}</span>}
                        {rows[t.id].done && <span className="sec-done" aria-label="Added"><Check size={14} strokeWidth={3} aria-hidden="true" /></span>}
                        <ChevronDown className="sec-arrow" size={20} aria-hidden="true" />
                      </button>
                    </h2>
                    {tab === t.id && <div className="sec-body" data-sec={t.id}>{inside(t.id)}</div>}
                  </section>
                ))}
              </div>
            </div>
          </div>
          {!wide && (
            <div className="pane preview-pane" aria-label="Preview of your page">
              {/* The page exactly as visitors get it, to try out. */}
              <Stage as="div" theme={later.profile.theme}>
                <ProfileView bundle={later} keep={false} folded quizFirst={tab === "quiz"} />
              </Stage>
            </div>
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

      {wide && view !== "preview" && (
        <div className="preview side" aria-label="Live preview">
          <div className="view-bar">
            <div className="view-switch" role="group" aria-label="Preview size">
              <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")}>Phone</button>
              <button type="button" aria-pressed={device === "computer"} onClick={() => setDevice("computer")}>Computer</button>
            </div>
            <span className="view-hint">Click a part to edit it</span>
            <button type="button" className="view-try" onClick={() => show("preview")}>Try the page</button>
          </div>
          <PreviewFrame key={device} mode={device} focus={tab ? SHOWS[tab] : null} watch={shape} parts={PARTS} onPick={jump}>
            <Live bundle={later} />
          </PreviewFrame>
        </div>
      )}

      {poster && (
        <ShareModal title="Your wall as a picture" username={preview.profile.username} draw={(c) => drawWallPoster(c, preview.profile, approved)} onClose={() => setPoster(false)} />
      )}

      {quizStory && quizReady && (
        <ShareModal title="Your quiz card" username={preview.profile.username} path="/quiz" draw={(c) => drawQuizCard(c, preview.profile, quizReady.questions[0].q, quizReady.questions.length)} onClose={() => setQuizStory(false)} />
      )}

      {story && (
        <ShareModal title="Your story card" username={preview.profile.username} draw={(c) => drawStoryCard(c, preview.profile, photos)} onClose={() => setStory(false)} />
      )}
    </main>
  );
}
