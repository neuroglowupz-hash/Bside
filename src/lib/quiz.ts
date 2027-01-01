import type { Quiz } from "./types";

/** Only finished questions are shown or published: the question, all three answers and the right one tapped. */
export function cleanQuiz(quiz: Quiz | null | undefined): Quiz | null {
  if (!quiz) return null;
  const done = quiz.questions
    .map((item, i) => ({ q: item.q.trim(), options: item.options.map((o) => o.trim()), answer: quiz.answers[i] ?? -1 }))
    // A visitor's copy arrives with no answers at all, so there is nothing to check there.
    .filter((item) => item.q && item.options.length === 3 && item.options.every(Boolean) && (!quiz.answers.length || [0, 1, 2].includes(item.answer)))
    .slice(0, 5);
  if (!done.length) return null;
  return {
    questions: done.map(({ q, options }) => ({ q, options })),
    // A visitor's copy has no answers, and stays that way.
    answers: quiz.answers.length ? done.map((item) => item.answer) : [],
  };
}

/** Questions with answers already written, so making a quiz is mostly tapping. */
export const READY: { q: string; options: [string, string, string] }[] = [
  { q: "What is my comfort food?", options: ["Pizza", "Noodles", "Ice cream"] },
  { q: "My perfect free day?", options: ["Sleeping in", "Out with friends", "Shows all day"] },
  { q: "What do I do when I am upset?", options: ["Go quiet", "Talk it out", "Eat something"] },
  { q: "Where would I go tomorrow?", options: ["Mountains", "A beach", "A big city"] },
  { q: "How fast do I reply?", options: ["In seconds", "Hours later", "I forget to"] },
  { q: "What is my go-to drink?", options: ["Tea", "Coffee", "Something cold"] },
  { q: "What scares me the most?", options: ["Insects", "The dark", "Speaking on stage"] },
  { q: "Early bird or night owl?", options: ["Early bird", "Night owl", "Depends on the day"] },
  { q: "What would I buy first with spare money?", options: ["Clothes", "A gadget", "Food"] },
  { q: "What am I like in a group photo?", options: ["Posing", "Making faces", "Hiding at the back"] },
];
