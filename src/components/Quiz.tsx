"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Confetti } from "./Confetti";
import { Choices, Progress, tick, wait } from "./QuizBits";
import { ShareModal } from "./ShareModal";
import { getItem, ready, setItem } from "@/lib/device";
import { quizBoard, takeQuiz } from "@/lib/extras";
import { cleanQuiz, titleFor } from "@/lib/quiz";
import { cleanUsername, usernameProblem } from "@/lib/username";
import { hasProfanity } from "@/lib/safety";
import { pageLink, whatsapp } from "@/lib/site";
import { drawScoreCard } from "@/lib/storyCard";
import type { Profile, Quiz as QuizData, QuizScore } from "@/lib/types";

/** What the player tapped, kept with the questions it was about. */
type Kept = QuizScore & { asked?: string };

/** "How well do you know me?": one go each, then a score to show off. */
export function Quiz({ profile, quiz, scores, keep }: { profile: Profile; quiz: QuizData | null | undefined; scores: QuizScore[]; keep: boolean }) {
  const shown = cleanQuiz(quiz);
  const [player, setPlayer] = useState("");
  /* The question on screen, or null before the start. */
  const [step, setStep] = useState<number | null>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [back, setBack] = useState(false);
  const [locked, setLocked] = useState(false);
  const [marking, setMarking] = useState(false);
  const [result, setResult] = useState<Kept | null>(null);
  const [board, setBoard] = useState<QuizScore[]>(scores);
  const [message, setMessage] = useState("");
  const [sharing, setSharing] = useState(false);
  const [challenge, setChallenge] = useState("");
  const card = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const owner = profile.display_name || profile.username;
  const doneKey = `bside:quiz:${profile.username}`;
  const asked = shown?.questions.map((item) => item.q).join("|") ?? "";

  useEffect(() => {
    ready().then(() => {
      setPlayer(getItem("bside:name") ?? "");
      if (!keep) return;
      try {
        const kept = JSON.parse(getItem(doneKey) ?? "null") as Kept | null;
        // A new set of questions is a new go.
        setResult(kept && (!kept.asked || kept.asked === asked) ? kept : null);
      } catch {
        setResult(null);
      }
      quizBoard(profile, scores).then(setBoard).catch(() => {});
    });
  }, [keep, profile.id, profile.username, asked]);

  useEffect(() => {
    if (!result) return;
    setChallenge(`I got ${result.score}/${result.total} on how well I know ${owner}: "${titleFor(result.score, result.total).title}". Think you can beat me? ${pageLink(profile.username)}/quiz`);
  }, [result]);

  // Bring each new screen of the quiz to the top, but never scroll the editor's preview.
  useEffect(() => {
    if (!keep || !moved.current) return;
    const box = card.current;
    if (!box) return;
    const top = box.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.35) window.scrollTo({ top: window.scrollY + top - 56, behavior: "smooth" });
  }, [step, result, marking]);

  if (!shown) return null;
  const total = shown.questions.length;
  const leader = board[0];

  function start(e: FormEvent) {
    e.preventDefault();
    if (hasProfanity(player)) return setMessage("Keep it kind. Pick another name.");
    (document.activeElement as HTMLElement | null)?.blur?.();
    setMessage("");
    setPicks([]);
    setBack(false);
    moved.current = true;
    setStep(0);
  }

  async function choose(option: number) {
    if (step === null || locked) return;
    const next = [...picks];
    next[step] = option;
    setPicks(next);
    setLocked(true);
    setMessage("");
    tick();
    // Long enough to see which one was taken.
    await wait(360);
    if (step + 1 < total) {
      setBack(false);
      setStep(step + 1);
      setLocked(false);
      return;
    }
    setMarking(true);
    try {
      const [got] = await Promise.all([takeQuiz(profile, shown!, player, next, keep), wait(1200)]);
      const kept = { ...got, asked };
      setResult(kept);
      setStep(null);
      if (keep) {
        setItem(doneKey, JSON.stringify(kept));
        if (got.player !== "anon") setItem("bside:name", got.player);
        quizBoard(profile, scores).then(setBoard).catch(() => {});
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "That did not send. Tap your answer again.");
    } finally {
      setMarking(false);
      setLocked(false);
    }
  }

  function goBack() {
    if (step === null || locked) return;
    setBack(true);
    setStep(step === 0 ? null : step - 1);
  }

  // Their nickname from the quiz is offered as the name of their own page.
  const nick = result && result.player !== "anon" ? result.player : "";
  const named = cleanUsername(nick);
  const make = nick && !usernameProblem(named) ? `/make?name=${encodeURIComponent(nick)}` : "/make";
  const verdict = result ? titleFor(result.score, result.total) : null;
  const marks = result?.marks?.length === total ? result.marks : null;
  const missed = marks ? shown.questions.map((item, i) => ({ item, i })).filter(({ i }) => !marks[i]) : [];
  const question = step === null ? null : shown.questions[step];

  return (
    <section className="quiz" aria-label="Friendship quiz">
      <h2 className="section-title">How well do you know me?</h2>
      <div className="quiz-card cut" ref={card} data-playing={question ? true : undefined}>
        {result && verdict ? (
          <>
            <Confetti />
            <p className="quiz-title">{verdict.title}</p>
            <p className="quiz-score">{result.score} of {result.total}</p>
            {marks && (
              <p className="quiz-dots" aria-label={`${result.score} right, ${total - result.score} missed`}>
                {marks.map((ok, i) => <i key={i} data-ok={ok} aria-hidden="true">{ok ? "✓" : "✕"}</i>)}
              </p>
            )}
            <p>{verdict.line}</p>
            <div className="quiz-turn">
              <h3>Now see who knows you</h3>
              <p>Your own quiz takes under a minute. You only tap.</p>
              <a className="stamp-button quiz-go" href={make}>Make my quiz</a>
            </div>
            <div className="quiz-share">
              <a className="paper-button" href={whatsapp(challenge)} target="_blank" rel="noopener noreferrer">Dare your friends</a>
              <button type="button" className="paper-button" onClick={() => setSharing(true)}>Score card</button>
            </div>
            {missed.length > 0 && (
              <div className="quiz-missed">
                <h3>You missed {missed.length === 1 ? "this one" : "these"}</h3>
                <ul>
                  {missed.map(({ item, i }) => (
                    <li key={i}>
                      <span>{item.q}</span>
                      {result.picks && item.options[result.picks[i]] && <small>You said “{item.options[result.picks[i]]}”</small>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : marking ? (
          <div className="quiz-marking" role="status">
            <span aria-hidden="true"><i /><i /><i /></span>
            <p>Checking how well you know {owner}</p>
          </div>
        ) : question ? (
          <>
            <Progress step={step!} total={total} />
            <div key={step} className={`quiz-slide ${back ? "back" : ""}`}>
              <p className="quiz-step">Question {step! + 1} of {total}</p>
              <p className="quiz-question">{question.q}</p>
              <Choices options={question.options} picked={picks[step!]} locked={locked} onPick={choose} />
            </div>
            <button type="button" className="quiet quiz-back" onClick={goBack}>Back</button>
          </>
        ) : (
          <form className="quiz-start" onSubmit={start}>
            <p className="quiz-lead">{total} {total === 1 ? "question" : "questions"} about {owner}. One go.</p>
            {leader && <p className="quiz-beat">Top score: <strong>{leader.player}</strong> with <strong>{leader.score}/{leader.total}</strong>. Can you beat it?</p>}
            <input className="line-input" value={player} maxLength={24} autoComplete="nickname" enterKeyHint="go" placeholder="your name (optional)" aria-label="Your name for the quiz" onChange={(e) => setPlayer(e.target.value)} />
            <button type="submit" className="stamp-button quiz-go">Start the quiz</button>
          </form>
        )}
        <p className="form-note" role="status">{message}</p>
      </div>
      {board.length > 0 && !question && !marking && (
        <div className="quiz-board">
          <h3>Who knows {owner} best</h3>
          <ol>
            {board.slice(0, 5).map((row, i) => (
              <li key={`${row.player}-${i}`} data-me={result && row.player === result.player && row.score === result.score ? true : undefined}>
                <span>{i + 1}. {row.player}</span>
                <strong>{row.score}/{row.total}</strong>
              </li>
            ))}
          </ol>
        </div>
      )}
      {sharing && result && (
        <ShareModal title="Your score card" username={profile.username} path="/quiz" draw={(c) => drawScoreCard(c, profile, result)} onClose={() => setSharing(false)} />
      )}
    </section>
  );
}
