import type { Quiz } from "./types";

/** Only finished questions are shown or published: words for the question and all three answers. */
export function cleanQuiz(quiz: Quiz | null | undefined): Quiz | null {
  if (!quiz) return null;
  const done = quiz.questions
    .map((item, i) => ({ q: item.q.trim(), options: item.options.map((o) => o.trim()), answer: quiz.answers[i] ?? 0 }))
    .filter((item) => item.q && item.options.length === 3 && item.options.every(Boolean))
    .slice(0, 5);
  if (!done.length) return null;
  return {
    questions: done.map(({ q, options }) => ({ q, options })),
    // A visitor's copy has no answers, and stays that way.
    answers: quiz.answers.length ? done.map((item) => item.answer) : [],
  };
}
