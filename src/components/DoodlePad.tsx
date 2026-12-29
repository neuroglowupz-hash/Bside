"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { INKS, PAD_H, PAD_W, fitDoodle, paintDoodle } from "@/lib/doodle";
import type { Doodle } from "@/lib/types";

export function DoodlePad({ value, onChange }: { value: Doodle; onChange: (d: Doodle) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<{ c: number; p: number[] } | null>(null);
  const [ink, setInk] = useState(0);

  const redraw = (d: Doodle) => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx && canvas.current) paintDoodle(ctx, d, canvas.current.width, canvas.current.height);
  };
  useEffect(() => redraw(value), [value]);

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return [
      Math.round(Math.min(PAD_W, Math.max(0, ((e.clientX - box.left) / box.width) * PAD_W))),
      Math.round(Math.min(PAD_H, Math.max(0, ((e.clientY - box.top) / box.height) * PAD_H))),
    ];
  };

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    live.current = { c: ink, p: point(e) };
    redraw({ v: 1, s: [...value.s, live.current] });
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const stroke = live.current;
    if (!stroke) return;
    const [x, y] = point(e);
    if (Math.hypot(x - stroke.p[stroke.p.length - 2], y - stroke.p[stroke.p.length - 1]) < 2) return;
    stroke.p.push(x, y);
    redraw({ v: 1, s: [...value.s, stroke] });
  };
  const up = () => {
    if (!live.current) return;
    const stroke = live.current;
    live.current = null;
    onChange(fitDoodle({ v: 1, s: [...value.s, stroke] }));
  };

  return (
    <div className="pad">
      <canvas
        ref={canvas}
        width={PAD_W * 2}
        height={PAD_H * 2}
        aria-label="Drawing pad. Draw with your finger or mouse."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <div className="inks">
        {INKS.map((c, i) => (
          <button
            key={c.name}
            type="button"
            className="ink"
            style={{ background: c.hex }}
            aria-label={`${c.name} ink`}
            aria-pressed={ink === i}
            onClick={() => setInk(i)}
          />
        ))}
        <button type="button" className="pad-action" onClick={() => onChange({ v: 1, s: value.s.slice(0, -1) })}>Undo</button>
        <button type="button" className="pad-action" onClick={() => onChange({ v: 1, s: [] })}>Clear</button>
      </div>
    </div>
  );
}

export function DoodleView({ doodle }: { doodle: Doodle }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) paintDoodle(ctx, doodle, PAD_W * 2, PAD_H * 2);
  }, [doodle]);
  return <canvas ref={canvas} width={PAD_W * 2} height={PAD_H * 2} className="doodle-view" role="img" aria-label="A doodle" />;
}
