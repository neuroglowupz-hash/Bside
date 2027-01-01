"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Choices, tick } from "./QuizBits";
import { cleanQuiz, copyIdea, PACKS } from "@/lib/quiz";
import type { Quiz } from "@/lib/types";

const EMPTY: Quiz = { questions: [], answers: [] };
const blank = () => ({ q: "", options: ["", "", ""] });
const full = (item: Quiz["questions"][number]) => !!item.q.trim() && item.options.every((o) => o.trim());

/** Up to five questions, three answers each. Tapping an answer marks it as yours. */
export function QuizEditor({ quiz, onChange }: { quiz: Quiz | null | undefined; onChange: (quiz: Quiz) => void }) {
  const { questions, answers } = quiz ?? EMPTY;
  /* Which questions show their text boxes. The rest show big answers to tap. */
  const [writing, setWriting] = useState<boolean[]>(() => questions.map((item) => !full(item)));
  const key = questions.map((_, k) => answers[k] ?? -1);
  const change = (index: number, patch: Partial<Quiz["questions"][number]>) =>
    onChange({ questions: questions.map((item, i) => (i === index ? { ...item, ...patch } : item)), answers: key });
  const pick = (index: number, option: number) => {
    tick();
    onChange({ questions, answers: key.map((a, k) => (k === index ? option : a)) });
  };
  const write = (index: number, on: boolean) => setWriting((list) => questions.map((_, k) => (k === index ? on : !!list[k])));
  const unused = (like?: string) => {
    const pack = PACKS.find((p) => p.ideas.some((idea) => idea.q === like)) ?? PACKS[0];
    return pack.ideas.filter((idea) => !questions.some((item) => item.q === idea.q));
  };
  const ready = cleanQuiz(quiz)?.questions.length ?? 0;

  /** Swaps one ready-made question for another from the same set. */
  const swap = (index: number) => {
    const rest = unused(questions[index].q);
    const next = rest[Math.floor(Math.random() * rest.length)];
    if (!next) return;
    write(index, false);
    onChange({ questions: questions.map((item, i) => (i === index ? copyIdea(next) : item)), answers: key.map((a, k) => (k === index ? -1 : a)) });
  };

  const add = (item: Quiz["questions"][number]) => {
    setWriting((list) => [...questions.map((_, k) => !!list[k]), !full(item)]);
    onChange({ questions: [...questions, item], answers: [...key, -1] });
  };

  if (!questions.length) {
    return (
      <>
        <p className="hint">Five questions. You only tap your answers, and friends get one go each.</p>
        <p className="quiz-count">Who is it for?</p>
        <div className="packs">
          {PACKS.map((pack) => (
            <button key={pack.id} type="button" className="paper-button" onClick={() => {
              setWriting([]);
              onChange({ questions: pack.ideas.slice(0, 5).map(copyIdea), answers: [-1, -1, -1, -1, -1] });
            }}>{pack.name}</button>
          ))}
        </div>
        <button type="button" className="quiet" onClick={() => { setWriting([true]); onChange({ questions: [blank()], answers: [-1] }); }}>Write my own</button>
      </>
    );
  }

  return (
    <>
      <p className="quiz-count" role="status">
        {ready === questions.length ? `All ${ready} ready.` : `${ready} of ${questions.length} ready. Tap your answer on each one.`}
      </p>
      {questions.map((item, i) => (
        <div key={i} className="quiz-edit" data-picked={[0, 1, 2].includes(key[i]) || undefined}>
          {writing[i] ? (
            <>
              <label className="field">Question {i + 1}
                <input value={item.q} maxLength={90} onChange={(e) => change(i, { q: e.target.value })} />
              </label>
              {item.options.map((option, j) => (
                <div key={j} className="quiz-answer" data-right={key[i] === j || undefined}>
                  <button type="button" className="mine" aria-pressed={key[i] === j} aria-label={`Answer ${j + 1} of question ${i + 1} is mine`} onClick={() => pick(i, j)}>
                    {key[i] === j && <Check size={18} strokeWidth={3.5} aria-hidden="true" />}
                  </button>
                  <input value={option} maxLength={40} placeholder={`answer ${j + 1}`} aria-label={`Answer ${j + 1} of question ${i + 1}`}
                    onChange={(e) => change(i, { options: item.options.map((o, k) => (k === j ? e.target.value : o)) })} />
                </div>
              ))}
            </>
          ) : (
            <>
              <p className="quiz-q">{i + 1}. {item.q}</p>
              <Choices options={item.options} picked={key[i]} onPick={(j) => pick(i, j)} />
            </>
          )}
          <div className="quiz-edit-tools">
            {writing[i]
              ? <button type="button" className="quiet" disabled={!full(item)} onClick={() => write(i, false)}>Done writing</button>
              : <button type="button" className="quiet" onClick={() => write(i, true)}>Change words</button>}
            {!writing[i] && <button type="button" className="quiet" onClick={() => swap(i)}>Swap</button>}
            <button type="button" className="quiet" aria-label={`Remove question ${i + 1}`} onClick={() => {
              setWriting((list) => questions.map((_, k) => !!list[k]).filter((_, k) => k !== i));
              onChange({ questions: questions.filter((_, k) => k !== i), answers: key.filter((_, k) => k !== i) });
            }}>
              Remove
            </button>
          </div>
        </div>
      ))}
      {questions.length < 5 && (
        <button type="button" className="paper-button" onClick={() => add(unused(questions[questions.length - 1]?.q)[0] ? copyIdea(unused(questions[questions.length - 1]?.q)[0]) : blank())}>
          Add a question
        </button>
      )}
    </>
  );
}
