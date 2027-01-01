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

export type Idea = { q: string; options: [string, string, string] };
export type PackId = "friend" | "partner" | "family" | "class";

const idea = (q: string, a: string, b: string, c: string): Idea => ({ q, options: [a, b, c] });

/** Questions with answers already written, so making a quiz is only tapping. */
export const PACKS: { id: PackId; name: string; ideas: Idea[] }[] = [
  {
    id: "friend",
    name: "Best friend",
    ideas: [
      idea("What is my comfort food?", "Pizza", "Noodles", "Ice cream"),
      idea("My perfect free day?", "Sleeping in", "Out with friends", "Shows all day"),
      idea("What do I do when I am upset?", "Go quiet", "Talk it out", "Eat something"),
      idea("Where would I go tomorrow?", "Mountains", "A beach", "A big city"),
      idea("How fast do I reply?", "In seconds", "Hours later", "I forget to"),
      idea("What is my go-to drink?", "Tea", "Coffee", "Something cold"),
      idea("What am I like in a group photo?", "Posing", "Making faces", "Hiding at the back"),
      idea("What would I buy first with spare money?", "Clothes", "A gadget", "Food"),
    ],
  },
  {
    id: "partner",
    name: "Partner",
    ideas: [
      idea("What makes me feel loved?", "Kind words", "Time together", "Little gifts"),
      idea("My ideal date?", "Dinner out", "A film at home", "A long walk"),
      idea("When we argue, I…", "Go quiet", "Talk it out", "Want a hug"),
      idea("What did I notice about you first?", "Your smile", "Your voice", "Your style"),
      idea("The best surprise for me?", "Flowers", "My favourite food", "A day out"),
      idea("What am I like in the morning?", "Wide awake", "Only after coffee", "Do not talk to me"),
      idea("What do I steal from you?", "Your hoodie", "Your food", "Your charger"),
      idea("Who says sorry first?", "Me", "You", "Neither of us"),
    ],
  },
  {
    id: "family",
    name: "Family",
    ideas: [
      idea("What was I like as a kid?", "Quiet", "Loud", "Pure trouble"),
      idea("What do I argue about most?", "The remote", "Food", "Whose turn it is"),
      idea("Who do I tell news to first?", "A parent", "A brother or sister", "A friend"),
      idea("What am I most likely to lose?", "My keys", "My phone", "My patience"),
      idea("How does my room look?", "Spotless", "Messy but I know where things are", "Do not open the door"),
      idea("When do I wake up on a holiday?", "Early", "Around noon", "After five calls"),
      idea("What do I borrow without asking?", "Clothes", "A charger", "Money"),
      idea("My favourite meal at home?", "A home classic", "Takeaway", "Dessert"),
    ],
  },
  {
    id: "class",
    name: "Classmates",
    ideas: [
      idea("Where do I like to sit?", "Front row", "The middle", "Back row"),
      idea("Me the night before an exam?", "Calm and ready", "Reading everything", "Asleep"),
      idea("Best part of the day?", "Lunch break", "The last class", "Going home"),
      idea("What am I doing in a boring class?", "Drawing", "On my phone", "Actually listening"),
      idea("Me in a group project?", "Does it all", "Makes the slides", "Disappears"),
      idea("My best subject?", "Maths or science", "Languages", "Art or sport"),
      idea("What is in my bag?", "Snacks", "Everything", "Almost nothing"),
      idea("Me in five years?", "Living abroad", "Running something", "Still deciding"),
    ],
  },
];

export const packById = (id: PackId) => PACKS.find((p) => p.id === id) ?? PACKS[0];

export const copyIdea = (item: Idea) => ({ q: item.q, options: [...item.options] as string[] });

/** A name for how well they did. Teasing, never unkind. */
export function titleFor(score: number, total: number): { title: string; line: string } {
  const part = total ? score / total : 0;
  if (part === 1) return { title: "Mind reader", line: "Every single one. Have you been reading a diary?" };
  if (part >= 0.75) return { title: "Inner circle", line: "Very close. Only a little slipped past you." };
  if (part >= 0.6) return { title: "Solid friend", line: "You pay attention. Most of the time." };
  if (part >= 0.4) return { title: "Friendly face", line: "You know the basics. Time to catch up." };
  if (score > 0) return { title: "Polite stranger", line: "You two need a long talk." };
  return { title: "Who are you again?", line: "Not one. That takes real talent." };
}
