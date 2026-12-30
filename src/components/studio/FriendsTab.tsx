"use client";

import { useState, type ReactNode } from "react";
import { QuizEditor } from "@/components/QuizEditor";
import { WallNote } from "@/components/WallNote";
import { dayToIso, isAhead, isoToDay, shortDate } from "@/lib/dates";
import { hasProfanity } from "@/lib/safety";
import type { Profile, ProfileBundle, Quiz, RollPhoto, WallEntry } from "@/lib/types";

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

interface Props {
  bundle: ProfileBundle;
  set: (patch: Partial<Profile>) => void;
  setQuiz: (quiz: Quiz) => void;
  moderate: (id: string, patch: Partial<WallEntry> | null) => Promise<boolean>;
  moderatePhoto: (photo: RollPhoto, approve: boolean) => void;
  say: (message: string) => void;
  poster: () => void;
}

export function Fold({ title, note, open, children }: { title: string; note?: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="panel fold" open={open || undefined}>
      <summary><span>{title}</span>{note && <span className="hint">{note}</span>}</summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

/** Everything friends can do, and everything waiting for your yes. */
export function FriendsTab({ bundle, set, setQuiz, moderate, moderatePhoto, say, poster }: Props) {
  const { profile, entries, roll } = bundle;
  const [sure, setSure] = useState("");
  const [peeking, setPeeking] = useState<string[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const waitingNotes = entries.filter((e) => !e.is_approved);
  const approved = entries.filter((e) => e.is_approved);
  const waitingPhotos = roll.filter((p) => !p.is_approved);
  const shownPhotos = roll.filter((p) => p.is_approved);
  const stale = !!profile.question_set_at && Date.now() - Date.parse(profile.question_set_at) > 7 * 86_400_000;
  const ask = (question: string) => set({ question, question_set_at: question ? new Date().toISOString() : null });
  const questions = bundle.quiz?.questions.length ?? 0;

  const note = (e: WallEntry) => {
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
              if (replies[e.id] === undefined) return;
              const reply = replies[e.id].trim();
              if (hasProfanity(reply)) return say("Keep it kind. Change the wording and try again.");
              moderate(e.id, { owner_reply: reply }).then((done) => done && say(reply ? "Reply added under the note." : "Reply removed."));
            }}>Reply</button>
          </span>
        )}
      </li>
    );
  };

  const picture = (p: RollPhoto) => (
    <li key={p.id} className={p.is_approved ? "" : "waiting"}>
      <img decoding="async" src={p.image_url} alt={p.caption || `Photo from ${p.author_name}`} />
      <span className="signed">{p.author_name}{p.caption && `: ${p.caption}`}</span>
      {p.report_count > 0 && <span className="reported">Reported {p.report_count}×</span>}
      {p.is_approved && isAhead(p.shows_at) && <span className="signed">shows {shortDate(p.shows_at, profile.timezone)}</span>}
      <span className="moderate-actions">
        {!p.is_approved && <button type="button" onClick={() => moderatePhoto(p, true)}>Approve</button>}
        <button type="button" onClick={() => (sure === p.id ? moderatePhoto(p, false) : setSure(p.id))}>{sure === p.id ? "Tap again to delete" : "Delete"}</button>
      </span>
    </li>
  );

  return (
    <>
      {waitingNotes.length + waitingPhotos.length > 0 && (
        <section className="panel">
          <h2>Waiting for your yes</h2>
          {waitingNotes.length > 0 && <ul className="moderate">{waitingNotes.map(note)}</ul>}
          {waitingPhotos.length > 0 && <ul className="moderate grid">{waitingPhotos.map(picture)}</ul>}
        </section>
      )}

      <section className="panel">
        <h2>Question of the week</h2>
        {stale && <p className="hint">This one is over a week old. A new question brings friends back.</p>}
        <label className="field">Ask your friends
          <input value={profile.question} maxLength={100} onChange={(e) => ask(e.target.value)} />
        </label>
        <div className="chips">
          {QUESTIONS.filter((q) => q !== profile.question).slice(0, 2).map((q) => (
            <button key={q} type="button" onClick={() => ask(q)}>{q}</button>
          ))}
          <button type="button" onClick={() => {
            const others = QUESTIONS.slice(2).filter((q) => q !== profile.question);
            ask(others[Math.floor(Math.random() * others.length)]);
          }}>Surprise me</button>
        </div>
      </section>

      <Fold title="Friendship quiz" note={questions ? `${questions} questions` : "Off"}>
        <QuizEditor quiz={bundle.quiz} onChange={setQuiz} />
        {(bundle.scores?.length ?? 0) > 0 && <p className="hint">{bundle.scores!.length} {bundle.scores!.length === 1 ? "friend has" : "friends have"} played.</p>}
      </Fold>

      <Fold title="Time capsule" note={profile.capsule_opens_at ? "Set" : "Off"}>
        <p className="hint">Friends can seal a note that stays shut until the day you pick.</p>
        <label className="field">Opens on
          <input type="date" value={isoToDay(profile.capsule_opens_at)} min={isoToDay(new Date(Date.now() + 86_400_000).toISOString())} onChange={(e) => set({ capsule_opens_at: dayToIso(e.target.value) })} />
        </label>
        <label className="field">Name it
          <input value={profile.capsule_title} maxLength={40} onChange={(e) => set({ capsule_title: e.target.value })} />
        </label>
        {profile.capsule_opens_at && <p className="hint">Notes already sealed keep their own date if you change this.</p>}
      </Fold>

      <section className="panel">
        <label className="check"><input type="checkbox" checked={profile.roll_enabled} onChange={(e) => set({ roll_enabled: e.target.checked })} /> Let friends add photos</label>
        <label className="check"><input type="checkbox" checked={profile.wall_auto_approve} onChange={(e) => set({ wall_auto_approve: e.target.checked })} /> Show new notes without asking me</label>
      </section>

      <Fold title="On your wall" note={String(approved.length)}>
        {approved.length === 0 && <p className="hint">Nothing on the wall yet. Share your link to get the first note.</p>}
        {approved.length > 0 && <button type="button" className="paper-button" onClick={poster}>Save the wall as a picture</button>}
        <ul className="moderate">{approved.map(note)}</ul>
      </Fold>

      {shownPhotos.length > 0 && (
        <Fold title="Friends' photos" note={String(shownPhotos.length)}>
          <ul className="moderate grid">{shownPhotos.map(picture)}</ul>
        </Fold>
      )}
    </>
  );
}
