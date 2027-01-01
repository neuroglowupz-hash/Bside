"use client";

import { cleanQuiz, READY } from "@/lib/quiz";
import type { Quiz } from "@/lib/types";

const EMPTY: Quiz = { questions: [], answers: [] };

/** Up to five questions, three answers each. A question counts once the right answer is tapped. */
export function QuizEditor({ quiz, onChange }: { quiz: Quiz | null | undefined; onChange: (quiz: Quiz) => void }) {
  const { questions, answers } = quiz ?? EMPTY;
  const change = (index: number, patch: Partial<Quiz["questions"][number]>) =>
    onChange({ questions: questions.map((item, i) => (i === index ? { ...item, ...patch } : item)), answers });
  const pick = (index: number, option: number) => onChange({ questions, answers: questions.map((_, k) => (k === index ? option : answers[k] ?? -1)) });
  const unused = () => READY.filter((idea) => !questions.some((item) => item.q === idea.q));
  const copy = (idea: (typeof READY)[number]) => ({ q: idea.q, options: [...idea.options] });
  const ready = cleanQuiz(quiz)?.questions.length ?? 0;

  /** Swaps one ready-made question for the next one not yet used. */
  const swap = (index: number) => {
    const next = unused()[Math.floor(Math.random() * unused().length)];
    if (!next) return;
    onChange({ questions: questions.map((item, i) => (i === index ? copy(next) : item)), answers: questions.map((_, k) => (k === index ? -1 : answers[k] ?? -1)) });
  };

  if (!questions.length) {
    return (
      <>
        <p className="hint">Five questions, and you only tap your answers. Friends get one go and a score to post.</p>
        <button type="button" className="stamp-button" onClick={() => onChange({ questions: READY.slice(0, 5).map(copy), answers: [-1, -1, -1, -1, -1] })}>
          Give me 5 ready questions
        </button>
        <button type="button" className="quiet" onClick={() => onChange({ questions: [{ q: "", options: ["", "", ""] }], answers: [-1] })}>Write my own</button>
      </>
    );
  }

  return (
    <>
      <p className="quiz-count" role="status">
        {ready === questions.length ? `All ${ready} ready.` : `${ready} of ${questions.length} ready. Tap your answer on each one.`}
      </p>
      {questions.map((item, i) => (
        <div key={i} className="quiz-edit" data-picked={[0, 1, 2].includes(answers[i]) || undefined}>
          <label className="field">Question {i + 1}
            <input value={item.q} maxLength={90} onChange={(e) => change(i, { q: e.target.value })} />
          </label>
          {item.options.map((option, j) => (
            <div key={j} className="quiz-answer" data-right={answers[i] === j || undefined}>
              <input type="radio" name={`right-${i}`} checked={answers[i] === j} aria-label={`Answer ${j + 1} of question ${i + 1} is right`} onChange={() => pick(i, j)} />
              <input value={option} maxLength={40} placeholder={`answer ${j + 1}`} aria-label={`Answer ${j + 1} of question ${i + 1}`}
                onChange={(e) => change(i, { options: item.options.map((o, k) => (k === j ? e.target.value : o)) })} />
            </div>
          ))}
          <div className="quiz-edit-tools">
            <button type="button" className="quiet" onClick={() => swap(i)}>Another question</button>
            <button type="button" className="quiet" aria-label={`Remove question ${i + 1}`} onClick={() => onChange({ questions: questions.filter((_, k) => k !== i), answers: answers.filter((_, k) => k !== i) })}>
              Remove
            </button>
          </div>
        </div>
      ))}
      {questions.length < 5 && (
        <button type="button" className="paper-button" onClick={() => onChange({
          questions: [...questions, unused()[0] ? copy(unused()[0]) : { q: "", options: ["", "", ""] }],
          answers: [...questions.map((_, k) => answers[k] ?? -1), -1],
        })}>
          Add a question
        </button>
      )}
    </>
  );
}
