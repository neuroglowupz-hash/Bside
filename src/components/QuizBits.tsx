"use client";

import { Check } from "lucide-react";

/** Three big answers. The one tapped fills in at once, so there is no doubt it landed. */
export function Choices({ options, picked, onPick, locked = false }: {
  options: string[];
  picked: number | undefined;
  onPick: (option: number) => void;
  /** Already answered, waiting to move on. */
  locked?: boolean;
}) {
  return (
    <div className="choices" data-locked={locked || undefined}>
      {options.map((option, i) => (
        <button key={i} type="button" className="choice" aria-pressed={picked === i} onClick={() => !locked && onPick(i)}>
          <span className="choice-dot" aria-hidden="true">{picked === i && <Check size={16} strokeWidth={3.5} />}</span>
          <span className="choice-words">{option}</span>
        </button>
      ))}
    </div>
  );
}

/** One block for each question, filled as you go. */
export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-label={`Question ${step + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => <i key={i} data-on={i <= step || undefined} />)}
    </div>
  );
}

/** A short buzz on phones that have one, like Android. */
export const tick = () => { try { navigator.vibrate?.(12); } catch {} };

export const wait = (ms: number) => new Promise((done) => window.setTimeout(done, ms));
