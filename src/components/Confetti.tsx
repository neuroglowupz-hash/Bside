const COLORS = ["#1c55b8", "#5aa6ff", "#9ed0ff", "#f2c33d", "#0f1a30"];

/** A short shower of paper bits. It runs once and fades; still screens show none. */
export function Confetti() {
  return (
    <span className="confetti" aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 8) * 0.06}s`, background: COLORS[i % COLORS.length] }} />
      ))}
    </span>
  );
}
