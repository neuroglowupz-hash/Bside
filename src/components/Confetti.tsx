const COLORS = ["#d9632b", "#6b7a3a", "#33486b", "#b5626b", "#f2c33d"];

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
