"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Art } from "./Art";
import { Confetti } from "./Confetti";
import { DoodlePad } from "./DoodlePad";
import { MakeYourOwn } from "./MakeYourOwn";
import { ShareModal } from "./ShareModal";
import { WallNote } from "./WallNote";
import { envelope, typewriter } from "@/lib/art";
import { postEntry, readDemoWall, readReported, reportItem, sortEntries } from "@/lib/data";
import { daysLeft, isAhead, shortDate } from "@/lib/dates";
import { cooldownLeft, hasProfanity, startCooldown } from "@/lib/safety";
import { getItem, ready, removeItem, setItem } from "@/lib/device";
import { splitSongText } from "@/lib/songs";
import { drawNoteCard } from "@/lib/storyCard";
import { isLive } from "@/lib/supabase";
import { SLAM_FIELDS, type Doodle, type EntryType, type NewWallEntry, type PaperStyle, type Profile, type Slam, type ThemeId, type WallEntry } from "@/lib/types";

const MODES: { id: EntryType; name: string }[] = [
  { id: "note", name: "Paper note" },
  { id: "song", name: "Song drop" },
  { id: "doodle", name: "Ink doodle" },
  { id: "slam", name: "Slam book" },
];
type Filter = "all" | "answer" | EntryType;
const FILTERS: { id: Filter; name: string }[] = [
  { id: "all", name: "All" },
  { id: "answer", name: "Answers" },
  { id: "song", name: "Songs" },
  { id: "doodle", name: "Doodles" },
  { id: "slam", name: "Slam book" },
];
const matches = (e: WallEntry, f: Filter) => f === "all" || (f === "answer" ? !!e.answer_to : e.entry_type === f);
const PAPERS: { id: PaperStyle; name: string }[] = [
  { id: "scrap", name: "Scrap" },
  { id: "ticket", name: "Ticket" },
  { id: "postcard", name: "Postcard" },
  { id: "chit", name: "Chit" },
];
const STARTERS = ["remember when ", "you still owe me ", "my favourite thing about you is "];
const HEADINGS: Record<ThemeId, string> = {
  open_journal: "Write in the margins",
  summer_clothesline: "Peg up a note",
  y2k_daisy: "Type me something",
  tokyo_zine: "Letters to the editor",
};
const EMPTY: Doodle = { v: 1, s: [] };
const TILTS = [-2.2, 1.6, -0.8, 2.4, -1.5, 1];
const NAME_KEY = "bside:name";

/** Torn paper and punched tickets need a shadow that follows their edge. */
const torn = (e: WallEntry) => e.entry_type === "note" && e.paper_style !== "postcard" && !isAhead(e.opens_at);

export function Wall({ profile, entries, sealed, theme, keep }: {
  profile: Profile;
  entries: WallEntry[];
  sealed: number;
  theme: ThemeId;
  /** False in previews: what you write shows up but is never saved or sent. */
  keep: boolean;
}) {
  const [mode, setMode] = useState<EntryType>("note");
  const [paper, setPaper] = useState<PaperStyle>("scrap");
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [doodle, setDoodle] = useState<Doodle>(EMPTY);
  const [mine, setMine] = useState<WallEntry[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [asking, setAsking] = useState("");
  const [sharing, setSharing] = useState<WallEntry | null>(null);
  const [answering, setAnswering] = useState(false);
  const [seal, setSeal] = useState(false);
  const [signedAs, setSignedAs] = useState("");
  const [message, setMessage] = useState("");
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [capsuleDays, setCapsuleDays] = useState(0);
  const [restored, setRestored] = useState(false);
  const [slam, setSlam] = useState<Slam>({});
  const [filter, setFilter] = useState<Filter>("all");
  /** When this visitor was here before, to mark what is new. */
  const [since, setSince] = useState("");
  const [party, setParty] = useState(0);
  const field = useRef<HTMLTextAreaElement>(null);
  const key = keep ? profile.username : `preview:${profile.username}`;
  const owner = profile.display_name || profile.username;
  const capsule = isAhead(profile.capsule_opens_at) ? profile.capsule_opens_at : null;

  const writingKey = `bside:writing:${profile.username}`;

  // Bring back notes left here, and anything half written.
  useEffect(() => {
    ready().then(() => {
      if (keep && (!isLive || profile.id.startsWith("sample"))) setMine(readDemoWall(profile.username));
      setHidden(readReported());
      setWait(keep ? cooldownLeft(key) : 0);
      setName(getItem(NAME_KEY) ?? "");
      if (!keep) return;
      const seenKey = `bside:seen:${profile.username}`;
      setSince(getItem(seenKey) ?? "");
      setItem(seenKey, new Date().toISOString());
      try {
        const half = JSON.parse(getItem(writingKey) ?? "null");
        if (half) {
          setMode(half.mode);
          setPaper(half.paper);
          setText(half.text);
          setDoodle(half.doodle);
        }
      } catch {
        // Nothing worth bringing back.
      }
      setRestored(true);
    });
  }, [keep, key, profile.id, profile.username]);

  useEffect(() => {
    if (!restored) return;
    if (text || doodle.s.length) setItem(writingKey, JSON.stringify({ mode, paper, text, doodle }));
    else removeItem(writingKey);
  }, [restored, mode, paper, text, doodle]);

  useEffect(() => {
    setCapsuleDays(capsule ? daysLeft(capsule) : 0);
  }, [capsule]);

  useEffect(() => {
    if (!wait) return;
    const id = window.setTimeout(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  function answer() {
    setAnswering(true);
    setMode("note");
    window.setTimeout(() => field.current?.focus(), 0);
  }

  function build(): NewWallEntry | string {
    const base = {
      author_name: name.trim().slice(0, 24) || "anon",
      paper_style: paper,
      song_url: null,
      doodle_data: null,
      slam: null,
      opens_at: seal && capsule ? capsule : null,
      answer_to: answering && profile.question ? profile.question : null,
    };
    if (mode === "doodle") {
      if (!doodle.s.length) return "Draw something on the pad first.";
      return { ...base, entry_type: "doodle", content: "", doodle_data: doodle };
    }
    if (mode === "slam") {
      const filled = Object.fromEntries(SLAM_FIELDS.flatMap((f) => (slam[f.key]?.trim() ? [[f.key, slam[f.key]!.trim().slice(0, 60)]] : []))) as Slam;
      if (Object.keys(filled).length < 2) return "Fill at least two blanks.";
      return { ...base, entry_type: "slam", content: "", slam: filled };
    }
    const value = text.trim();
    if (!value) return mode === "note" ? "Write a few words first." : "Name a song or paste a link first.";
    if (mode === "song" && /https?:\/\//i.test(value)) {
      const { link, title, artist } = splitSongText(value);
      if (!link) return "Only Spotify or YouTube links work here.";
      const words = title ? [title, artist].filter(Boolean).join(" - ") : link.label;
      return { ...base, entry_type: "song", content: words.slice(0, 140), song_url: link.url };
    }
    return { ...base, entry_type: mode, content: value.slice(0, 140) };
  }

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (busy || wait > 0) return;
    const next = build();
    if (typeof next === "string") return setMessage(next);
    if (hasProfanity(`${next.author_name} ${next.content} ${Object.values(next.slam ?? {}).join(" ")}`)) return setMessage("Keep it kind. Change the wording and try again.");
    if (keep && cooldownLeft(key)) return setWait(cooldownLeft(key));
    setBusy(true);
    try {
      const saved = await postEntry(profile, next, keep);
      // You see your own note even while it waits, marked as waiting.
      setMine((list) => [saved, ...list]);
      const where = saved.opens_at ? `Sealed until ${shortDate(saved.opens_at, profile.timezone)}.` : "Stuck on the wall.";
      setMessage(
        !saved.is_approved ? `Sent. It shows once ${owner} approves it.`
          : keep ? where : `${where} This is a preview, so nothing is saved.`,
      );
      setSignedAs(next.author_name);
      setParty((n) => n + 1);
      setFilter("all");
      setSlam({});
      setText("");
      setDoodle(EMPTY);
      setAnswering(false);
      setSeal(false);
      if (next.author_name !== "anon") setItem(NAME_KEY, next.author_name);
      if (keep) { startCooldown(key); setWait(60); }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  // With a keyboard and mouse, Enter sends. On phones it stays a new line.
  function enterSends(e: KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey && window.matchMedia?.("(pointer: fine)").matches) {
      e.preventDefault();
      submit();
    }
  }

  async function report(entry: WallEntry) {
    if (asking !== entry.id) return setAsking(entry.id);
    try {
      await reportItem(profile, "note", entry.id, keep, { author: entry.author_name, text: entry.content || (entry.entry_type === "slam" ? "a slam book page" : "a doodle") });
      setHidden((h) => [...h, entry.id]);
      setMessage(`Reported. ${owner} will check it.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The report did not send.");
    }
    setAsking("");
  }

  const all = sortEntries([...mine, ...entries.filter((x) => !mine.some((m) => m.id === x.id))]).filter((e) => !hidden.includes(e.id));
  const kinds = FILTERS.filter((f) => f.id === "all" || all.some((e) => matches(e, f.id)));
  const listed = all.filter((e) => matches(e, filter));
  const shut = sealed + mine.filter((e) => e.is_approved && isAhead(e.opens_at)).length;
  const typing = theme === "y2k_daisy";

  return (
    <section className="wall" aria-label="Guestbook wall">
      <h2 className="section-title">{HEADINGS[theme]}</h2>

      {profile.question && (
        <div className="question cut">
          <span className="pushpin" aria-hidden="true" />
          <p className="question-kicker">This week {owner} asks</p>
          <p className="question-text">{profile.question}</p>
          <button type="button" className="paper-button" aria-pressed={answering} onClick={answer}>
            {answering ? "Answering below" : "Answer it"}
          </button>
        </div>
      )}

      {capsule && (
        <div className="capsule cut">
          <Art svg={envelope()} className="capsule-art" />
          <div>
            <p className="capsule-title">{profile.capsule_title || "Time capsule"}</p>
            <p className="capsule-meta">
              {shut === 0 ? "Nothing sealed yet." : `${shut} sealed ${shut === 1 ? "note" : "notes"}.`} Opens {shortDate(capsule, profile.timezone)}
              {capsuleDays > 0 && `, in ${capsuleDays} ${capsuleDays === 1 ? "day" : "days"}`}.
            </p>
          </div>
        </div>
      )}

      <form className={`writer ${typing ? "typed" : ""}`} onSubmit={submit}>
        <div className="writer-paper cut">
          <div className="modes" role="group" aria-label="What to leave">
            {MODES.map((m) => (
              <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => { setMode(m.id); setMessage(""); }}>{m.name}</button>
            ))}
          </div>
          {answering && profile.question && (
            <p className="replying">
              Answering: {profile.question}
              <button type="button" onClick={() => setAnswering(false)}>Stop</button>
            </p>
          )}
          {mode === "note" && (
            <>
              <textarea ref={field} className={`note-input ${paper}`} value={text} maxLength={140} rows={3} placeholder="write something sweet" aria-label="Your note" onChange={(e) => setText(e.target.value)} onKeyDown={enterSends} />
              {!text && !answering && (
                <div className="starters" aria-label="Ways to start">
                  {STARTERS.map((s) => (
                    <button key={s} type="button" onClick={() => { setText(s); field.current?.focus(); }}>{s.trim()}…</button>
                  ))}
                </div>
              )}
              <div className="note-meta">
                <span className="papers" role="group" aria-label="Paper">
                  {PAPERS.map((p) => (
                    <button key={p.id} type="button" aria-pressed={paper === p.id} onClick={() => setPaper(p.id)}>{p.name}</button>
                  ))}
                </span>
                <span className="count">{text.length}/140</span>
              </div>
            </>
          )}
          {mode === "song" && (
            <input className="line-input" value={text} maxLength={200} placeholder="Song - Artist, or a link" aria-label="Song name or Spotify or YouTube link" onChange={(e) => setText(e.target.value)} />
          )}
          {mode === "doodle" && <DoodlePad value={doodle} onChange={setDoodle} />}
          {mode === "slam" && (
            <div className="slam-form">
              {SLAM_FIELDS.map((f) => (
                <label key={f.key}>{f.ask}
                  <input className="line-input" value={slam[f.key] ?? ""} maxLength={60} aria-label={f.ask} onChange={(e) => setSlam({ ...slam, [f.key]: e.target.value })} />
                </label>
              ))}
            </div>
          )}
          {capsule && (
            <label className="check seal">
              <input type="checkbox" checked={seal} onChange={(e) => setSeal(e.target.checked)} />
              Seal it until {shortDate(capsule, profile.timezone)}
            </label>
          )}
          <div className="send-row">
            <input className="line-input" value={name} maxLength={24} placeholder="your name (anon)" aria-label="Your nickname, optional" onChange={(e) => setName(e.target.value)} />
            <button type="submit" className="stamp-button" disabled={busy || wait > 0}>{busy ? "Sending" : wait > 0 ? `Wait ${wait}s` : seal ? "Seal it" : "Stick it"}</button>
          </div>
          <p className="form-note" role="status">{message}</p>
          {party > 0 && <Confetti key={party} />}
        </div>
        {typing && <Art svg={typewriter()} className="typewriter" />}
      </form>

      {signedAs && <MakeYourOwn nickname={signedAs} owner={owner} />}

      {all.length === 0 ? (
        <div className="empty-wall">
          <span className="blank-slip" aria-hidden="true" />
          <p>No notes yet. Yours would be the first {owner} reads.</p>
        </div>
      ) : (
        <>
          {kinds.length > 2 && (
            <div className="filters" role="group" aria-label="Show">
              {kinds.map((f) => (
                <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.name}</button>
              ))}
            </div>
          )}
          <ul className="slips">
            <AnimatePresence initial={false}>
              {listed.map((entry, i) => (
              <motion.li
                key={entry.id}
                className={entry.entry_type === "slam" || (entry.entry_type === "note" && entry.paper_style === "postcard") ? "wide" : ""}
                initial={{ opacity: 0, scale: 1.12, rotate: 0 }}
                animate={{ opacity: 1, scale: 1, rotate: TILTS[i % TILTS.length] }}
                exit={{ opacity: 0 }}
              >
                {entry.is_pinned && <span className="pushpin" title="Pinned" />}
                {since && entry.created_at > since && !mine.some((m) => m.id === entry.id) && <span className="new-tag">new</span>}
                <div className={torn(entry) ? "cut" : "lift"}><WallNote entry={entry} timeZone={profile.timezone} /></div>
                {entry.owner_heart && <p className="loved">Loved by {owner}</p>}
                {entry.owner_reply && <p className="reply"><strong>{owner}:</strong> {entry.owner_reply}</p>}
                {!entry.is_approved && <p className="waiting-tag">Waiting for {owner}&rsquo;s yes</p>}
                {entry.is_approved && !isAhead(entry.opens_at) && (
                  <div className="slip-actions">
                    <button type="button" onClick={() => setSharing(entry)}>Share</button>
                    <button type="button" onClick={() => report(entry)}>{asking === entry.id ? "Tap again to report" : "Report"}</button>
                  </div>
                )}
              </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}

      {sharing && (
        <ShareModal title="Share this note" username={profile.username} draw={(c) => drawNoteCard(c, profile, sharing)} onClose={() => setSharing(null)} />
      )}
    </section>
  );
}
