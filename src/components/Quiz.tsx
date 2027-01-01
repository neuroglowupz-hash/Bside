"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ClaimBar } from "./ClaimBar";
import { Confetti } from "./Confetti";
import { ShareModal } from "./ShareModal";
import { getItem, ready, setItem } from "@/lib/device";
import { quizBoard, takeQuiz } from "@/lib/extras";
import { cleanQuiz } from "@/lib/quiz";
import { cleanUsername, usernameProblem } from "@/lib/username";
import { hasProfanity } from "@/lib/safety";
import { drawScoreCard } from "@/lib/storyCard";
import type { Profile, Quiz as QuizData, QuizScore } from "@/lib/types";

const verdict = (score: number, total: number) =>
  score === total ? "Every single one. Best friend material."
    : score * 2 >= total ? "Not bad. You have been paying attention."
    : "Time for a long chai together.";

/** "How well do you know me?": one go each, then a score to show off. */
export function Quiz({ profile, quiz, scores, keep }: { profile: Profile; quiz: QuizData | null | undefined; scores: QuizScore[]; keep: boolean }) {
  const shown = cleanQuiz(quiz);
  const [player, setPlayer] = useState("");
  const [picks, setPicks] = useState<number[] | null>(null);
  const [result, setResult] = useState<QuizScore | null>(null);
  const [board, setBoard] = useState<QuizScore[]>(scores);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const owner = profile.display_name || profile.username;
  const doneKey = `bside:quiz:${profile.username}`;

  useEffect(() => {
    ready().then(() => {
      setPlayer(getItem("bside:name") ?? "");
      if (!keep) return;
      try {
        setResult(JSON.parse(getItem(doneKey) ?? "null"));
      } catch {
        setResult(null);
      }
      quizBoard(profile, scores).then(setBoard).catch(() => {});
    });
  }, [keep, profile.id, profile.username]);

  if (!shown) return null;
  const total = shown.questions.length;

  function start(e: FormEvent) {
    e.preventDefault();
    if (hasProfanity(player)) return setMessage("Keep it kind. Pick another name.");
    setMessage("");
    setPicks([]);
  }

  async function choose(option: number) {
    if (!picks || busy) return;
    const next = [...picks, option];
    if (next.length < total) return setPicks(next);
    setBusy(true);
    try {
      const got = await takeQuiz(profile, shown!, player, next, keep);
      setResult(got);
      setPicks(null);
      if (keep) {
        setItem(doneKey, JSON.stringify(got));
        if (got.player !== "anon") setItem("bside:name", got.player);
        setBoard(await quizBoard(profile, scores));
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "That did not send. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const question = picks ? shown.questions[picks.length] : null;
  // Their nickname from the quiz is offered as the name of their own page.
  const named = cleanUsername(result && result.player !== "anon" ? result.player : "");
  const guess = usernameProblem(named) ? "" : named;

  return (
    <section className="quiz" aria-label="Friendship quiz">
      <h2 className="section-title">How well do you know me?</h2>
      <div className="quiz-card cut">
        {result ? (
          <>
            <Confetti />
            <p className="quiz-score">{result.score} of {result.total}</p>
            <p>{verdict(result.score, result.total)}</p>
            <div className="quiz-turn">
              <h3>Now see who knows you</h3>
              <p>Make your own quiz in about a minute. Pick your name.</p>
              <ClaimBar initial={guess} want="quiz" action="Make mine" />
            </div>
            <button type="button" className="paper-button" onClick={() => setSharing(true)}>Share my score</button>
          </>
        ) : question ? (
          <>
            <p className="quiz-step">Question {picks!.length + 1} of {total}</p>
            <p className="quiz-question">{question.q}</p>
            {question.options.map((option, i) => (
              <button key={`${picks!.length}-${i}`} type="button" className="quiz-option" disabled={busy} onClick={() => choose(i)}>{option}</button>
            ))}
          </>
        ) : (
          <form className="quiz-start" onSubmit={start}>
            <p>{total} {total === 1 ? "question" : "questions"} about {owner}. One go each.</p>
            <input className="line-input" value={player} maxLength={24} placeholder="your name (anon)" aria-label="Your name for the quiz" onChange={(e) => setPlayer(e.target.value)} />
            <button type="submit" className="stamp-button">Start the quiz</button>
          </form>
        )}
        <p className="form-note" role="status">{message}</p>
      </div>
      {board.length > 0 && (
        <ol className="quiz-board" aria-label="Top scores">
          {board.slice(0, 5).map((row, i) => (
            <li key={`${row.player}-${i}`}>
              <span>{i + 1}. {row.player}</span>
              <strong>{row.score}/{row.total}</strong>
            </li>
          ))}
        </ol>
      )}
      {sharing && result && (
        <ShareModal title="Your score card" username={profile.username} path="/quiz" draw={(c) => drawScoreCard(c, profile, result)} onClose={() => setSharing(false)} />
      )}
    </section>
  );
}
