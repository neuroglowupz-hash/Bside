"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";

/**
 * The page shown at its true width and scaled to fit, so the preview matches
 * what visitors get. It only shows the page: it scrolls, follows the part being
 * edited, and a tap on a part says which editor to open.
 */
const WIDTHS = { phone: 390, computer: 1120, strip: 390 };
const PHONE_HEIGHT = 844;
const EDGE = 16; // the frame's border, both sides together

export type FrameMode = keyof typeof WIDTHS;

export function PreviewFrame<T extends string>({ mode, focus, watch, parts, onPick, children }: {
  mode: FrameMode;
  /** The part to bring into view: a selector, "" for the top, null to stay put. */
  focus: string | null;
  /** Changes when the page changes shape, so the part is found again. */
  watch: string;
  parts: readonly (readonly [string, T])[];
  onPick: (id: T) => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const seen = useRef<string | null>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  const width = WIDTHS[mode];
  const edge = mode === "strip" ? 0 : EDGE;
  const scale = mode === "phone"
    ? Math.min(1, (room.w - edge) / width, (room.h - edge) / PHONE_HEIGHT)
    : Math.min(1, (room.w - edge) / width);
  const height = mode === "phone" ? PHONE_HEIGHT : (room.h - edge) / scale;
  const ready = scale > 0 && height > 0;

  // Bring the part being edited into view, and outline it when the tab changes.
  useEffect(() => {
    if (!ready || focus === null) return;
    // Start at the top of the page. Only follow once something is edited.
    if (seen.current === null) {
      seen.current = focus;
      return;
    }
    let fade = 0;
    const id = window.setTimeout(() => {
      const el = screen.current;
      if (!el) return;
      const part = focus ? el.querySelector<HTMLElement>(focus) : null;
      const top = part ? el.scrollTop + (part.getBoundingClientRect().top - el.getBoundingClientRect().top) / scale - 24 : 0;
      el.scrollTo?.({ top: Math.max(0, top), behavior: "smooth" });
      if (part && seen.current !== focus) {
        part.classList.add("just-edited");
        fade = window.setTimeout(() => part.classList.remove("just-edited"), 1400);
      }
      seen.current = focus;
    }, 80);
    return () => { window.clearTimeout(id); window.clearTimeout(fade); };
  }, [focus, watch, mode, ready]);

  // The page inside cannot be clicked, so find the part under the pointer by its box.
  const under = (e: MouseEvent) => {
    for (const [selector, id] of parts) {
      const part = screen.current?.querySelector<HTMLElement>(selector);
      if (!part) continue;
      const r = part.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return { part, id };
    }
    return null;
  };

  const clear = () => screen.current?.querySelectorAll(".pointed").forEach((el) => el.classList.remove("pointed"));

  const point = (e: MouseEvent) => {
    const hit = under(e);
    clear();
    hit?.part.classList.add("pointed");
    if (screen.current) screen.current.style.cursor = hit ? "pointer" : "";
  };

  return (
    <div className={`view view-${mode}`} ref={box}>
      {ready && (
        <div className="view-shell" style={{ width: Math.round(width * scale), height: Math.round(height * scale) }}>
          <div
            className="view-screen"
            ref={screen}
            style={{ width, height, transform: `scale(${scale})` }}
            onClick={(e) => { const hit = under(e); clear(); if (hit) onPick(hit.id); }}
            onMouseMove={point}
            onMouseLeave={clear}
          >
            <div className="view-page" inert>{children}</div>
          </div>
        </div>
      )}
    </div>
  );
}
