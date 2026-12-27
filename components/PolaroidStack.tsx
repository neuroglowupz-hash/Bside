"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import type { ScrapbookPhoto } from "@/lib/types";

interface PolaroidStackProps {
  photos: ScrapbookPhoto[];
  monochromeMode: boolean;
}

const ROTATIONS = [-3, 2, -1.5];
const OFFSETS_X = [-12, 14, -4];
const OFFSETS_Y = [2, 13, 22];

export function PolaroidStack({ photos, monochromeMode }: PolaroidStackProps) {
  const ordered = [...photos].sort((a, b) => a.position - b.position).slice(0, 3);
  const [activeId, setActiveId] = useState<string | null>(ordered[0]?.id ?? null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [wasDragged, setWasDragged] = useState(false);

  useEffect(() => {
    if (ordered.length > 0 && !ordered.some((p) => p.id === activeId)) {
      setActiveId(ordered[0].id);
    }
  }, [ordered, activeId]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % ordered.length
        );
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + ordered.length) % ordered.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, ordered.length]);

  if (ordered.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)]/70 px-6 py-12 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
          empty roll
        </p>
        <p className="mt-1.5 text-xs text-[var(--text-muted)]">
          no polaroids developed yet.
        </p>
      </div>
    );
  }

  const activeIdx = Math.max(
    0,
    ordered.findIndex((p) => p.id === activeId)
  );

  function cycleNext(step = 1) {
    if (ordered.length <= 1) return;
    const nextIdx = (activeIdx + step + ordered.length) % ordered.length;
    setActiveId(ordered[nextIdx].id);
  }

  function handleDragEnd(_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (ordered.length <= 1) return;
    const flicked = Math.abs(info.offset.x) > 58 || Math.abs(info.velocity.x) > 360;
    if (flicked) {
      setWasDragged(true);
      cycleNext(info.offset.x < 0 ? 1 : -1);
      window.setTimeout(() => setWasDragged(false), 180);
    }
  }

  const stackHeight = ordered.length === 1 ? 338 : ordered.length === 2 ? 354 : 368;

  return (
    <section aria-label="Digital scrapbook" className="w-full">
      <div className="mb-3 flex items-center justify-between px-0.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
          scrapbook
        </span>
        <span className="font-mono text-[11px] tabular-nums tracking-[0.06em] text-[var(--text-muted)]">
          {ordered.length > 1 ? "drag / tap · " : ""}
          {String(activeIdx + 1).padStart(2, "0")} / {String(ordered.length).padStart(2, "0")}
        </span>
      </div>

      {/* Tactile Polaroid Deck */}
      <div
        className="relative mx-auto w-full select-none"
        style={{ height: `${stackHeight}px` }}
      >
        {ordered.map((photo, idx) => {
          const isFront = idx === activeIdx;
          const relativeDepth = (idx - activeIdx + ordered.length) % ordered.length;
          const rotation = isFront
            ? ordered.length === 1
              ? -1.5
              : idx % 2 === 0
                ? -1.5
                : 1.4
            : ROTATIONS[idx % ROTATIONS.length];
          const translateX = isFront
            ? 0
            : OFFSETS_X[relativeDepth % OFFSETS_X.length] ?? 12;
          const translateY = isFront
            ? 0
            : OFFSETS_Y[relativeDepth % OFFSETS_Y.length] ?? 14;
          const scale = isFront ? 1 : 0.945 - relativeDepth * 0.024;
          const zIndex = ordered.length - relativeDepth + (isFront ? 10 : 0);

          return (
            <motion.div
              key={photo.id}
              drag={isFront && ordered.length > 1 ? "x" : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.42}
              onDragEnd={isFront ? handleDragEnd : undefined}
              onTap={() => {
                if (wasDragged) return;
                if (isFront) {
                  setLightboxIndex(idx);
                } else {
                  setActiveId(photo.id);
                }
              }}
              initial={false}
              animate={{
                rotate: rotation,
                x: translateX,
                y: translateY,
                scale,
                opacity: isFront ? 1 : Math.max(0.7, 0.92 - relativeDepth * 0.14),
              }}
              whileHover={{
                y: isFront ? -3 : translateY - 5,
                scale: isFront ? 1.01 : scale + 0.015,
              }}
              whileDrag={{
                scale: 1.03,
                rotate: -4,
                cursor: "grabbing",
              }}
              transition={{
                type: "spring",
                stiffness: 300,
                damping: 26,
                mass: 0.78,
              }}
              style={{ zIndex }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (isFront) setLightboxIndex(idx);
                  else setActiveId(photo.id);
                }
              }}
              aria-label={
                isFront
                  ? `Expand or flick photo: ${photo.caption || `frame ${idx + 1}`}`
                  : `Bring frame ${idx + 1} to front`
              }
              className={`group absolute left-1/2 top-2 -translate-x-1/2 w-[82%] max-w-[298px] rounded-[2px] bg-[var(--frame-bg)] p-2.5 pb-10 text-left shadow-[0_18px_42px_rgba(0,0,0,0.42)] ring-1 ring-black/12 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                isFront && ordered.length > 1
                  ? "cursor-grab active:cursor-grabbing"
                  : "cursor-pointer"
              }`}
            >
              <div className="relative aspect-[4/4.05] w-full overflow-hidden rounded-[1px] bg-[#161616] ring-1 ring-black/10 pointer-events-none">
                <img
                  src={photo.image_url}
                  alt={photo.caption || `Scrapbook frame ${idx + 1}`}
                  draggable={false}
                  className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02] ${
                    monochromeMode ? "photo-mono" : "photo-natural"
                  }`}
                  loading={idx === 0 ? "eager" : "lazy"}
                />
                {isFront && (
                  <span
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-[#F4F4F4] opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100"
                    aria-hidden="true"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>

              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                <p className="truncate font-mono text-[10.5px] uppercase tracking-[0.04em] text-[var(--frame-ink)]">
                  {photo.caption || `frame 0${idx + 1}`}
                </p>
                <span className="shrink-0 font-mono text-[9.5px] text-[var(--frame-muted)]">
                  0{idx + 1}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Minimal frame dots */}
      {ordered.length > 1 && (
        <div className="mt-1 flex items-center justify-center gap-2">
          {ordered.map((photo, idx) => {
            const isFront = idx === activeIdx;
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => setActiveId(photo.id)}
                aria-label={`View polaroid ${idx + 1}`}
                className={`h-1 rounded-full transition-all duration-200 cursor-pointer ${
                  isFront
                    ? "w-5 bg-[var(--text-primary)]"
                    : "w-1.5 bg-[var(--border-strong)] hover:bg-[var(--text-muted)]"
                }`}
              />
            );
          })}
        </div>
      )}

      {/* Minimal Lightbox */}
      <AnimatePresence>
        {lightboxIndex !== null && ordered[lightboxIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setLightboxIndex(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Photo lightbox"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/92 p-4 backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close lightbox"
              className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#2a2a2a] bg-[#111111] text-[#F4F4F4] transition hover:border-[#444] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {ordered.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex(
                      (lightboxIndex - 1 + ordered.length) % ordered.length
                    );
                  }}
                  aria-label="Previous photo"
                  className="absolute left-3 sm:left-6 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#2a2a2a] bg-[#111111]/90 text-[#F4F4F4] transition hover:border-[#444] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex((lightboxIndex + 1) % ordered.length);
                  }}
                  aria-label="Next photo"
                  className="absolute right-3 sm:right-6 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#2a2a2a] bg-[#111111]/90 text-[#F4F4F4] transition hover:border-[#444] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            <motion.figure
              key={ordered[lightboxIndex].id}
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[430px] rounded-[2px] bg-[var(--frame-bg)] p-3.5 pb-12 shadow-[0_30px_90px_rgba(0,0,0,0.95)]"
            >
              <div className="relative w-full overflow-hidden rounded-[1px] bg-[#141414]">
                <img
                  src={ordered[lightboxIndex].image_url}
                  alt={ordered[lightboxIndex].caption || "Scrapbook frame"}
                  className={`max-h-[68dvh] w-full object-cover ${
                    monochromeMode ? "photo-mono" : "photo-natural"
                  }`}
                />
              </div>
              <figcaption className="mt-3 flex items-center justify-between gap-3 px-0.5">
                <span className="font-mono text-[11px] uppercase tracking-[0.04em] text-[var(--frame-ink)]">
                  {ordered[lightboxIndex].caption ||
                    `frame 0${lightboxIndex + 1}`}
                </span>
                <span className="font-mono text-[10px] tabular-nums text-[var(--frame-muted)]">
                  0{lightboxIndex + 1} / 0{ordered.length}
                </span>
              </figcaption>
            </motion.figure>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
