"use client";

import type { Quiz } from "@/lib/types";

const IDEAS = [
  "What is my comfort food?",
  "Which song do I play on repeat?",
  "What scares me the most?",
  "Where would I go tomorrow if I could?",
  "What do I do when I am upset?",
  "Which teacher did I fear the most?",
];
const EMPTY: Quiz = { questions: [], answers: [] };

/** Up to five questions, three answers each; tap the dot beside the right one. */
export function QuizEditor({ quiz, onChange }: { quiz: Quiz | null | undefined; onChange: (quiz: Quiz) => void }) {
  const { questions, answers } = quiz ?? EMPTY;
  const change = (index: number, patch: Partial<Quiz["questions"][number]>) =>
    onChange({ questions: questions.map((item, i) => (i === index ? { ...item, ...patch } : item)), answers });
  const unused = IDEAS.filter((idea) => !questions.some((item) => item.q === idea));

  return (
    <>
      <p className="hint">Friends get one go and a score to share. A question counts once all three answers are filled in.</p>
      {questions.map((item, i) => (
        <div key={i} className="quiz-edit">
          <label className="field">Question {i + 1}
            <input value={item.q} maxLength={90} onChange={(e) => change(i, { q: e.target.value })} />
          </label>
          {item.options.map((option, j) => (
            <div key={j} className="quiz-answer">
              <input type="radio" name={`right-${i}`} checked={answers[i] === j} aria-label={`Answer ${j + 1} of question ${i + 1} is right`}
                onChange={() => onChange({ questions, answers: answers.map((a, k) => (k === i ? j : a)) })} />
              <input value={option} maxLength={40} placeholder={`answer ${j + 1}`} aria-label={`Answer ${j + 1} of question ${i + 1}`}
                onChange={(e) => change(i, { options: item.options.map((o, k) => (k === j ? e.target.value : o)) })} />
            </div>
          ))}
          <button type="button" className="quiet" onClick={() => onChange({ questions: questions.filter((_, k) => k !== i), answers: answers.filter((_, k) => k !== i) })}>
            Remove question {i + 1}
          </button>
        </div>
      ))}
      {questions.length < 5 && (
        <button type="button" className="paper-button" onClick={() => onChange({ questions: [...questions, { q: unused[0] ?? "", options: ["", "", ""] }], answers: [...answers, 0] })}>
          Add a question
        </button>
      )}
    </>
  );
}
