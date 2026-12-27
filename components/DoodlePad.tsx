"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";

interface DoodlePadProps {
  value: string;
  onChange: (pathData: string) => void;
}

const VIEW_W = 240;
const VIEW_H = 90;
const MAX_PATH_CHARS = 7800;

interface Point {
  x: number;
  y: number;
}

function buildSmoothPath(strokes: Point[][]): string {
  const parts: string[] = [];
  for (const pts of strokes) {
    if (pts.length === 0) continue;
    const fx = Math.round(pts[0].x);
    const fy = Math.round(pts[0].y);
    if (pts.length === 1) {
      parts.push(`M${fx} ${fy}l0.5 0`);
      continue;
    }
    let d = `M${fx} ${fy}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = Math.round((pts[i].x + pts[i + 1].x) / 2);
      const my = Math.round((pts[i].y + pts[i + 1].y) / 2);
      d += `Q${Math.round(pts[i].x)} ${Math.round(pts[i].y)} ${mx} ${my}`;
    }
    const last = pts[pts.length - 1];
    d += `L${Math.round(last.x)} ${Math.round(last.y)}`;
    parts.push(d);
  }
  return parts.join(" ");
}

/**
 * Tactile inline monochrome finger/mouse drawing pad (240x90 viewBox).
 * Uses pointer capture + touch-action: none so mobile never scrolls while sketching.
 */
export function DoodlePad({ value, onChange }: DoodlePadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drawingRef = useRef(false);
  const [strokes, setStrokes] = useState<Point[][]>([]);

  // Reset internal strokes when parent clears value after posting
  useEffect(() => {
    if (!value && strokes.length > 0 && !drawingRef.current) {
      setStrokes([]);
    }
  }, [value, strokes.length]);

  function getPoint(e: React.PointerEvent<SVGSVGElement>): Point | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const x = Math.max(2, Math.min(VIEW_W - 2, ((e.clientX - rect.left) / rect.width) * VIEW_W));
    const y = Math.max(2, Math.min(VIEW_H - 2, ((e.clientY - rect.top) / rect.height) * VIEW_H));
    return { x, y };
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    e.preventDefault();
    const pt = getPoint(e);
    if (!pt) return;
    if (value.length > MAX_PATH_CHARS) return;

    drawingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);

    setStrokes((prev) => {
      const next = [...prev, [pt]];
      onChange(buildSmoothPath(next));
      return next;
    });
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!drawingRef.current) return;
    e.preventDefault();
    const pt = getPoint(e);
    if (!pt) return;

    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const currentStroke = prev[prev.length - 1];
      const last = currentStroke[currentStroke.length - 1];
      // Decimate closely packed points to keep SVG path ultra-compact (<3KB)
      if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 2.2) {
        return prev;
      }
      const nextPath = buildSmoothPath([
        ...prev.slice(0, -1),
        [...currentStroke, pt],
      ]);
      if (nextPath.length > MAX_PATH_CHARS) {
        drawingRef.current = false;
        return prev;
      }
      const next = [...prev.slice(0, -1), [...currentStroke, pt]];
      onChange(nextPath);
      return next;
    });
  }

  function handlePointerEnd(e: React.PointerEvent<SVGSVGElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }
  }

  function handleUndo() {
    setStrokes((prev) => {
      const next = prev.slice(0, -1);
      onChange(buildSmoothPath(next));
      return next;
    });
  }

  function handleClear() {
    setStrokes([]);
    onChange("");
  }

  const sizeBytes = value.length;

  return (
    <div className="space-y-1.5">
      <div className="relative overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--doodle-bg)]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          role="img"
          aria-label="Drawing pad"
          className="block h-[108px] w-full cursor-crosshair select-none touch-none"
        >
          {/* Faint baseline ruling like a receipt signature box */}
          <line
            x1="14"
            y1={VIEW_H - 16}
            x2={VIEW_W - 14}
            y2={VIEW_H - 16}
            stroke="var(--border)"
            strokeWidth="0.8"
            strokeDasharray="2 3"
          />
          {value && (
            <path
              d={value}
              fill="none"
              stroke="var(--doodle-stroke)"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>

        {!value && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            sign or sketch with finger / mouse
          </span>
        )}
      </div>

      <div className="flex items-center justify-between px-0.5">
        <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
          {sizeBytes > 0 ? `${(sizeBytes / 1024).toFixed(1)}kb svg` : "240×90 pad"}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokes.length === 0}
            className="inline-flex h-6 items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[9.5px] uppercase tracking-[0.06em] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] disabled:opacity-35 cursor-pointer"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            undo
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={!value}
            className="inline-flex h-6 items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[9.5px] uppercase tracking-[0.06em] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] disabled:opacity-35 cursor-pointer"
          >
            <Trash2 className="h-2.5 w-2.5" />
            clear
          </button>
        </div>
      </div>
    </div>
  );
}
