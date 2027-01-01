"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import { PixelIcon } from "./PixelIcon";
import { Choices, Progress, tick, wait } from "./QuizBits";
import { ShareModal } from "./ShareModal";
import { quietOwnerId } from "@/lib/auth";
import { blankProfile, clearDraft, isUsernameFree, loadOwn, publishPage, readDraft, readPublished, writeDraft, writePublished } from "@/lib/data";
import { getItem, ready, removeItem, setItem } from "@/lib/device";
import { cleanQuiz, copyIdea, PACKS, packById, type PackId } from "@/lib/quiz";
import { hasProfanity } from "@/lib/safety";
import { pageLink, whatsapp } from "@/lib/site";
import { drawQuizCard } from "@/lib/storyCard";
import { isLive, supabase } from "@/lib/supabase";
import type { ProfileBundle, Quiz } from "@/lib/types";
import { cleanUsername, usernameProblem } from "@/lib/username";

type Phase = "loading" | "start" | "ask" | "review" | "done";
type Item = Quiz["questions"][number];
type LinkState = { kind: "idle" | "checking" | "free" | "no"; text: string };

const KEPT = "bside:make";
const full = (item: Item) => !!item.q.trim() && item.options.every((o) => o.trim());
const blank = (): Item => ({ q: "", options: ["", "", ""] });
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** The first of these that nobody has is offered as their link. */
function linkIdeas(name: string): string[] {
  const base = cleanUsername(name.trim().replace(/\s+/g, ".")).replace(/^\.+|\.+$/g, "").slice(0, 16);
  if (!base) return [];
  const lucky = 10 + Math.floor(Math.random() * 90);
  return [base, `${base}.b`, `its.${base}`, `${base}_`, `${base}${lucky}`].map(cleanUsername).filter((n) => !usernameProblem(n));
}

/** "Make a friend quiz": a name, five taps, a link. Nothing else to fill in. */
export function QuizMaker() {
  const [phase, setPhase] = useState<Phase>("loading");
  /* Their page, if they already have one online. */
  const [own, setOwn] = useState<ProfileBundle | null>(null);
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [typed, setTyped] = useState(false);
  const [editLink, setEditLink] = useState(false);
  const [linkState, setLinkState] = useState<LinkState>({ kind: "idle", text: "" });
  const [pack, setPack] = useState<PackId | "own">("friend");
  const [items, setItems] = useState<Item[]>([]);
  const [answers, setAnswers] = useState<number[]>([]);
  const [step, setStep] = useState(0);
  const [writing, setWriting] = useState(false);
  const [back, setBack] = useState(false);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [story, setStory] = useState(false);
  const [canSend, setCanSend] = useState(false);
  const alive = useRef(true);
  /* Once it is published, the back button leaves instead of walking the old questions. */
  const over = useRef(false);

  useEffect(() => {
    alive.current = true;
    setCanSend(typeof navigator.share === "function");
    ready().then(async () => {
      let mine: ProfileBundle | null = null;
      try {
        if (!isLive) mine = readPublished();
        else {
          const { data } = await supabase().auth.getSession();
          if (data.session) mine = await loadOwn(data.session.user.id);
        }
      } catch {
        setMessage("Could not check for your page. Check your connection and reload.");
        return;
      }
      if (mine) {
        setOwn(mine);
        setName(mine.profile.display_name || mine.profile.username);
        setLink(mine.profile.username);
        over.current = !!cleanQuiz(mine.quiz);
        return setPhase(over.current ? "done" : "start");
      }
      const draft = readDraft();
      const asked = new URLSearchParams(window.location.search).get("name") ?? "";
      setName((draft?.profile.display_name || asked).slice(0, 40));
      if (draft?.profile.username) { setLink(draft.profile.username); setTyped(true); }
      // Half made before a reload: carry on from the same question.
      try {
        const kept = JSON.parse(getItem(KEPT) ?? "null");
        if (kept?.items?.length && !asked) {
          setName(kept.name); setLink(kept.link); setTyped(true); setPack(kept.pack);
          setItems(kept.items); setAnswers(kept.answers); setStep(Math.min(kept.step, kept.items.length - 1));
          setWriting(!full(kept.items[Math.min(kept.step, kept.items.length - 1)]));
          for (let i = 0; i <= Math.min(kept.step, kept.items.length - 1); i++) window.history.pushState({ make: "ask", step: i }, "");
          return setPhase("ask");
        }
      } catch {
        removeItem(KEPT);
      }
      setPhase("start");
    });
    return () => { alive.current = false; };
  }, []);

  useEffect(() => {
    if (!own && items.length && (phase === "ask" || phase === "review")) setItem(KEPT, JSON.stringify({ name, link, pack, items, answers, step }));
  }, [items, answers, step, phase]);

  // The phone's own back button steps back through the questions.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const at = e.state as { make?: Phase; step?: number } | null;
      if (over.current) return window.history.back();
      setBack(true);
      setLocked(false);
      setMessage("");
      if (at?.make === "ask") { setStep(at.step ?? 0); setPhase("ask"); }
      else if (at?.make === "review") setPhase("review");
      else setPhase((now) => (now === "done" || now === "loading" ? now : "start"));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (phase !== "loading") window.scrollTo(0, 0);
    if (phase === "ask" && items[step]) setWriting(!full(items[step]));
  }, [phase, step]);

  // Offer a free link made from their name, or check the one they typed.
  useEffect(() => {
    if (own || phase !== "start") return;
    const ideas = typed ? [link] : linkIdeas(name);
    if (typed && usernameProblem(link)) return setLinkState({ kind: "no", text: usernameProblem(link)! });
    if (!ideas.length) {
      if (!typed) setLink("");
      return setLinkState({ kind: "idle", text: "" });
    }
    setLinkState({ kind: "checking", text: "Checking your link" });
    let stale = false;
    const id = window.setTimeout(async () => {
      try {
        for (const idea of ideas) {
          const free = await isUsernameFree(idea);
          if (stale) return;
          if (!free) continue;
          if (!typed) setLink(idea);
          return setLinkState({ kind: "free", text: "" });
        }
        setLinkState({ kind: "no", text: "That link is taken. Try another." });
        if (!typed) { setLink(ideas[0]); setEditLink(true); }
      } catch {
        if (!stale) setLinkState({ kind: "no", text: "Could not check that link. Check your connection." });
      }
    }, 350);
    return () => { stale = true; window.clearTimeout(id); };
  }, [name, typed, typed ? link : "", phase, own]);

  function go(next: "ask" | "review", at = 0) {
    window.history.pushState({ make: next, step: at }, "");
    setStep(at);
    setPhase(next);
    setLocked(false);
    setMessage("");
  }

  function begin(e: FormEvent) {
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (!own) {
      if (!name.trim()) return setMessage("Type your name first.");
      if (hasProfanity(name) || hasProfanity(link)) return setMessage("Keep it kind. Pick another name.");
      if (!link) { setEditLink(true); return setMessage("Type the end of your link."); }
      if (linkState.kind !== "free") return setMessage(linkState.kind === "checking" ? "Still checking your link. Tap again in a moment." : "Pick a free link first.");
    }
    const next = pack === "own" ? [blank()] : packById(pack).ideas.slice(0, 5).map(copyIdea);
    setItems(next);
    setAnswers(next.map(() => -1));
    setBack(false);
    setWriting(pack === "own");
    go("ask", 0);
  }

  const ahead = () => {
    setBack(false);
    // Changing one answer from the list goes straight back to the list.
    const rest = items.every((row, k) => k === step || (answers[k] >= 0 && full(row)));
    if (rest) go("review");
    else if (step + 1 < items.length) go("ask", step + 1);
    else go("review");
  };

  async function answer(option: number) {
    if (locked) return;
    tick();
    setAnswers((list) => items.map((_, k) => (k === step ? option : list[k] ?? -1)));
    // While writing, tapping only marks the answer.
    if (writing) return;
    setLocked(true);
    await wait(360);
    if (alive.current) ahead();
  }

  function swap() {
    const pool = (pack === "own" ? PACKS[0] : packById(pack)).ideas.filter((idea) => !items.some((item) => item.q === idea.q));
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (!next) return;
    setItems(items.map((item, i) => (i === step ? copyIdea(next) : item)));
    setAnswers(items.map((_, k) => (k === step ? -1 : answers[k] ?? -1)));
    setBack(false);
    setWriting(false);
  }

  const edit = (patch: Partial<Item>) => setItems(items.map((item, i) => (i === step ? { ...item, ...patch } : item)));

  function addOwn() {
    setItems([...items, blank()]);
    setAnswers([...answers, -1]);
    setBack(false);
    go("ask", items.length);
  }

  function dropOwn() {
    const left = items.filter((_, k) => k !== step);
    setItems(left);
    setAnswers(answers.filter((_, k) => k !== step));
    go("review");
  }

  async function publish() {
    const quiz = cleanQuiz({ questions: items, answers });
    if (!quiz) return setMessage("Tap your answer on at least one question.");
    setBusy(true);
    setMessage("");
    try {
      if (own) {
        if (isLive) {
          const saved = await supabase().from("quizzes").upsert({ profile_id: own.profile.id, ...quiz });
          if (saved.error) throw new Error("The quiz did not save. Try again.");
        } else writePublished({ ...own, quiz });
        setOwn({ ...own, quiz });
      } else {
        const kept = readDraft();
        const base: ProfileBundle = kept ?? { profile: blankProfile(isLive ? "on-this-device" : "demo-owner", link, zone()), photos: [], entries: [], roll: [], sealed: 0, developing: 0 };
        const page: ProfileBundle = { ...base, quiz, profile: { ...base.profile, username: link, display_name: base.profile.display_name || name.trim() } };
        if (isLive) {
          writeDraft(page);
          setItem("bside:publish", "yes");
          const owner = await quietOwnerId();
          const live = await publishPage({ ...page, profile: { ...page.profile, id: owner } }, owner);
          clearDraft();
          setOwn({ ...live, quiz, scores: [] });
        } else {
          if (!(await isUsernameFree(link))) throw new Error("That username is taken. Pick another.");
          writePublished(page);
          removeItem("bside:draft");
          setOwn(page);
        }
        removeItem("bside:publish");
        removeItem("bside:claim");
      }
      removeItem(KEPT);
      window.history.replaceState({ make: "done" }, "");
      over.current = true;
      setPhase("done");
    } catch (err) {
      const why = err instanceof Error ? err.message : "That did not publish. Try again.";
      if (/username|reserved/i.test(why)) {
        setTyped(true);
        setEditLink(true);
        setPhase("start");
      }
      setMessage(why.replace(" under About you", ""));
    } finally {
      setBusy(false);
    }
  }

  const item = items[step];
  const quizNow = own ? cleanQuiz(own.quiz) : null;
  const address = phase === "done" && own ? `${pageLink(own.profile.username)}/quiz` : "";
  const dare = `How well do you know me? Take my quiz: ${address}`;
  const played = [...(own?.scores ?? [])].sort((a, b) => b.score - a.score);

  async function send() {
    try {
      await navigator.share({ text: "How well do you know me?", url: address });
    } catch {
      // Closed without sending.
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setMessage("Link copied.");
    } catch {
      setMessage(`Copy this link: ${address}`);
    }
  }

  return (
    <main className="mk">
      <header className="mk-top">
        <a className="brand" href="/"><PixelIcon name="logo" />bside</a>
        {own && <a href="/edit">Edit my page</a>}
      </header>

      {phase === "loading" && <p className="loading" role="status">{message || "One moment"}</p>}

      {phase === "start" && (
        <form className="mk-card" onSubmit={begin}>
          <h1>{own ? "Make your friend quiz" : "How well do your friends know you?"}</h1>
          <p className="mk-lead">Five taps, then send the link. Takes under a minute.</p>
          {!own && (
            <>
              <label className="field">Your name
                <input value={name} maxLength={40} autoComplete="given-name" enterKeyHint="done" placeholder="What friends call you" onChange={(e) => setName(e.target.value)} />
              </label>
              {editLink ? (
                <label className="field">Your link
                  <span className="with-prefix">mybside.in/<input value={link} autoCapitalize="none" spellCheck={false} onChange={(e) => { setTyped(true); setLink(cleanUsername(e.target.value)); }} /></span>
                </label>
              ) : link && linkState.kind !== "no" && (
                <p className="mk-link">
                  <span>mybside.in/<strong>{link}</strong></span>
                  <button type="button" className="quiet" onClick={() => setEditLink(true)}>Change</button>
                </p>
              )}
              <p className={`name-check ${linkState.kind === "no" ? "no" : ""}`} role="status">{linkState.text}</p>
            </>
          )}
          <fieldset className="mk-packs">
            <legend>Who is it for?</legend>
            <div className="packs">
              {[...PACKS.map((p) => ({ id: p.id as PackId | "own", name: p.name })), { id: "own" as const, name: "My own questions" }].map((p) => (
                <button key={p.id} type="button" className="pack" aria-pressed={pack === p.id} onClick={() => setPack(p.id)}>
                  {pack === p.id && <Check size={16} strokeWidth={3.5} aria-hidden="true" />}
                  {p.name}
                </button>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="mk-go">Start</button>
          <p className="form-note" role="status">{message}</p>
        </form>
      )}

      {phase === "ask" && item && (
        <div className="mk-card">
          <Progress step={step} total={items.length} />
          <div key={`${step}-${item.q && !writing ? item.q : "own"}`} className={`quiz-slide ${back ? "back" : ""}`}>
            <p className="quiz-step">Question {step + 1} of {items.length}</p>
            {writing ? (
              <div className="mk-write">
                <label className="field">Your question
                  <input value={item.q} maxLength={90} placeholder="What do I always lose?" onChange={(e) => edit({ q: e.target.value })} />
                </label>
                <p className="mk-hint">Three answers. Tap the circle next to yours.</p>
                {item.options.map((option, j) => (
                  <div key={j} className="quiz-answer" data-right={answers[step] === j || undefined}>
                    <button type="button" className="mine" aria-pressed={answers[step] === j} aria-label={`Answer ${j + 1} is mine`} onClick={() => answer(j)}>
                      {answers[step] === j && <Check size={18} strokeWidth={3.5} aria-hidden="true" />}
                    </button>
                    <input value={option} maxLength={40} placeholder={`answer ${j + 1}`} aria-label={`Answer ${j + 1}`}
                      onChange={(e) => edit({ options: item.options.map((o, k) => (k === j ? e.target.value : o)) })} />
                  </div>
                ))}
                <button type="button" className="mk-go" disabled={!full(item) || ![0, 1, 2].includes(answers[step])} onClick={() => {
                  setWriting(false);
                  ahead();
                }}>Next</button>
              </div>
            ) : (
              <>
                <h1 className="quiz-question">{item.q}</h1>
                <p className="mk-hint">Tap your answer</p>
                <Choices options={item.options} picked={answers[step] >= 0 ? answers[step] : undefined} locked={locked} onPick={answer} />
              </>
            )}
          </div>
          <div className="mk-tools">
            <button type="button" className="quiet" onClick={() => window.history.back()}>Back</button>
            {!writing && <button type="button" className="quiet" onClick={() => setWriting(true)}>Change words</button>}
            {pack !== "own" && !writing && <button type="button" className="quiet" onClick={swap}>Swap question</button>}
            {pack === "own" && items.length > 1 && <button type="button" className="quiet" onClick={dropOwn}>Remove</button>}
          </div>
        </div>
      )}

      {phase === "review" && (
        <div className="mk-card">
          <h1>Your answers</h1>
          <p className="mk-lead">Tap one to change it.</p>
          <ol className="mk-review">
            {items.map((row, i) => (
              <li key={i}>
                <button type="button" onClick={() => { setBack(true); go("ask", i); }}>
                  <span><small>{row.q || "Question not written yet"}</small><strong>{row.options[answers[i]] || "Tap to answer"}</strong></span>
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
          {pack === "own" && items.length < 5 && <button type="button" className="mk-plain" onClick={addOwn}>Add another question</button>}
          <button type="button" className="mk-go" disabled={busy} onClick={publish}>{busy ? "Publishing" : own ? "Put it on my page" : "Get my quiz link"}</button>
          <p className="mk-hint">
            {own ? "It goes on your page right away." : `This publishes your page at mybside.in/${link}.`} Friends see the questions, not your answers.
          </p>
          <p className="form-note" role="status">{message}</p>
        </div>
      )}

      {phase === "done" && own && (
        <div className="mk-card">
          <h1>Your quiz is ready</h1>
          <p className="mk-lead">Send it and see who knows you.</p>
          <p className="mk-address">{address.replace(/^https?:\/\/(www\.)?/, "")}</p>
          <a className="mk-go" href={whatsapp(dare)} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
          <div className="mk-pair">
            <button type="button" className="mk-plain" onClick={() => setStory(true)}>Story card</button>
            <button type="button" className="mk-plain" onClick={copy}>Copy link</button>
          </div>
          {canSend && <button type="button" className="mk-plain" onClick={send}>Share another way</button>}
          <p className="form-note" role="status">{message}</p>
          {played.length > 0 && (
            <div className="mk-board">
              <h2>Who knows you best</h2>
              <ol className="who-knows">
                {played.slice(0, 10).map((row, i) => (
                  <li key={`${row.player}-${i}`}><span>{i + 1}. {row.player}</span><strong>{row.score}/{row.total}</strong></li>
                ))}
              </ol>
            </div>
          )}
          <div className="mk-next">
            <a href="/edit">Add a photo, or sign up to keep it</a>
            <button type="button" className="quiet" onClick={() => {
              if (!window.confirm("Make a new quiz? It replaces this one once you publish it.")) return;
              setPack("friend");
              over.current = false;
              window.history.pushState({ make: "start" }, "");
              setPhase("start");
              setMessage("");
            }}>Make a new one</button>
          </div>
        </div>
      )}

      {story && own && quizNow && (
        <ShareModal title="Your quiz card" username={own.profile.username} path="/quiz" draw={(c) => drawQuizCard(c, own.profile, quizNow.questions[0].q, quizNow.questions.length)} onClose={() => setStory(false)} />
      )}
    </main>
  );
}
