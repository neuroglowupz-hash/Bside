import type { Doodle } from "./types";

export const PAD_W = 300;
export const PAD_H = 200;
/** The database allows 5 KB, so stay a little under it. */
export const MAX_BYTES = 5000;

export const INKS = [
  { name: "Espresso", hex: "#3b2a20" },
  { name: "Forest", hex: "#2f5d3a" },
  { name: "Dusty rose", hex: "#b5626b" },
  { name: "Faded navy", hex: "#33486b" },
  { name: "Charcoal", hex: "#3a3836" },
];

export const size = (d: Doodle) => JSON.stringify(d).length;

/** Thin out points until the drawing fits in under 5 KB of text. */
export function fitDoodle(d: Doodle): Doodle {
  let out = d;
  for (let gap = 3; size(out) > MAX_BYTES && gap <= 24; gap += 3) {
    out = {
      v: 1,
      s: d.s.map((stroke) => {
        const p = stroke.p.slice(0, 2);
        for (let i = 2; i < stroke.p.length - 2; i += 2) {
          const dx = stroke.p[i] - p[p.length - 2];
          const dy = stroke.p[i + 1] - p[p.length - 1];
          if (dx * dx + dy * dy >= gap * gap) p.push(stroke.p[i], stroke.p[i + 1]);
        }
        if (stroke.p.length > 2) p.push(...stroke.p.slice(-2));
        return { c: stroke.c, p };
      }),
    };
  }
  while (size(out) > MAX_BYTES && out.s.length > 1) out = { v: 1, s: out.s.slice(0, -1) };
  return out;
}

/** Ignore anything that is not a well formed drawing before painting it. */
export function isDoodle(value: unknown): value is Doodle {
  const d = value as Doodle;
  return (
    !!d && d.v === 1 && Array.isArray(d.s) &&
    d.s.every((s) => Number.isInteger(s?.c) && Array.isArray(s.p) && s.p.every((n) => Number.isFinite(n)))
  );
}

export function paintDoodle(ctx: CanvasRenderingContext2D, d: Doodle, width: number, height: number) {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / PAD_W, height / PAD_H);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  for (const stroke of d.s) {
    ctx.strokeStyle = INKS[stroke.c]?.hex ?? INKS[0].hex;
    ctx.beginPath();
    ctx.moveTo(stroke.p[0], stroke.p[1]);
    if (stroke.p.length === 2) ctx.lineTo(stroke.p[0] + 0.1, stroke.p[1]);
    for (let i = 2; i < stroke.p.length; i += 2) ctx.lineTo(stroke.p[i], stroke.p[i + 1]);
    ctx.stroke();
  }
  ctx.restore();
}
