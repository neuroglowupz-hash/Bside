"use client";

import { useEffect, useRef, useState } from "react";
import { motion, type PanInfo } from "framer-motion";
import { Art } from "./Art";
import { Overlay } from "./Overlay";
import { clothespin, satinBow } from "@/lib/art";
import { MAX_PHOTOS, type Photo, type PhotoFilter, type PhotoLayout, type StickerId, type ThemeId } from "@/lib/types";

interface Props {
  photos: Photo[];
  layout: PhotoLayout;
  theme: ThemeId;
  filter: PhotoFilter;
  stickers: StickerId[];
  dateStamp?: boolean;
}

interface ViewProps extends Props {
  ordered: Photo[];
  next: (step?: number) => void;
  open: (photo: Photo) => void;
}

const flicked = (info: PanInfo) => Math.abs(info.offset.x) > 60 || Math.abs(info.velocity.x) > 450;

/** "2026-05-17" as a film camera printed it: '26 05 17 */
export const stampText = (day: string | null | undefined) => {
  const match = /^\d\d(\d\d)-(\d\d)-(\d\d)/.exec(day ?? "");
  return match ? `'${match[1]} ${match[2]} ${match[3]}` : undefined;
};

const label = (p: Photo) => (p.caption ? `Open photo: ${p.caption}` : "Open photo");

const PLACES = [
  [{ x: 0, y: 6, rotate: -4 }],
  [{ x: -32, y: 22, rotate: -4 }, { x: 54, y: -4, rotate: 6 }],
  [{ x: -4, y: 44, rotate: -4 }, { x: 62, y: -2, rotate: 7 }, { x: -62, y: 4, rotate: -9 }],
];

// On the clothesline every top edge has to stay near the rope.
const PEGGED = [
  [{ x: 0, y: 10, rotate: -3 }],
  [{ x: -40, y: 12, rotate: -4 }, { x: 56, y: 2, rotate: 6 }],
  [{ x: 0, y: 14, rotate: -3 }, { x: 64, y: 2, rotate: 7 }, { x: -64, y: 4, rotate: -8 }],
];

function Pile({ ordered, next, open, theme, stickers, dateStamp }: ViewProps) {
  const hanging = theme === "summer_clothesline";
  const shown = ordered.slice(0, 3);
  const places = (hanging ? PEGGED : PLACES)[shown.length - 1];
  return (
    <div className={`pile pile-${shown.length}`}>
      {hanging && <div className="rope rope-photos" aria-hidden="true" />}
      {shown.map((photo, i) => (
        <motion.button
          key={photo.id}
          type="button"
          className="polaroid cut"
          aria-label={label(photo)}
          style={{ zIndex: 10 - i }}
          initial={false}
          animate={places[i]}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          drag={i === 0 && ordered.length > 1 ? "x" : false}
          dragSnapToOrigin
          dragElastic={0.7}
          whileTap={{ scale: 0.98 }}
          onDragEnd={(_: unknown, info: PanInfo) => flicked(info) && next()}
          onTap={() => (i === 0 ? open(photo) : next(i))}
        >
          {hanging ? (
            <Art svg={clothespin()} className="pin" />
          ) : i === 0 && stickers.includes("satin_bow") ? (
            <Art svg={satinBow()} className="bow" />
          ) : (
            <span className={`tape tape-${i}`} />
          )}
          <span className="shot" data-date={dateStamp ? stampText(photo.taken_on) : undefined}><img decoding="sync" src={photo.image_url} alt={photo.caption} draggable={false} /></span>
          <span className="caption">{photo.caption}</span>
        </motion.button>
      ))}
    </div>
  );
}

function FilmStrip({ ordered, next, open, dateStamp }: ViewProps) {
  // A long roll scrolls sideways; a short one can be flicked round.
  const long = ordered.length > 3;
  const frames = long ? [...ordered].sort((a, b) => a.position - b.position) : ordered;
  return (
    <motion.div
      className={`strip cut ${long ? "long" : ""}`}
      drag={!long && ordered.length > 1 ? "x" : false}
      dragSnapToOrigin
      dragElastic={0.35}
      onDragEnd={(_: unknown, info: PanInfo) => flicked(info) && next()}
    >
      {frames.map((photo, i) => (
        <motion.button key={photo.id} type="button" className="frame" aria-label={label(photo)} layout={!long} onTap={() => open(photo)}>
          <span className="shot" data-date={dateStamp ? stampText(photo.taken_on) : undefined}><img decoding="async" src={photo.image_url} alt={photo.caption} draggable={false} /></span>
          <span className="edge">
            <span>{photo.caption}</span>
            <span>{i + 1}A</span>
          </span>
        </motion.button>
      ))}
    </motion.div>
  );
}

/** Small prints in rows of three, like a contact sheet. */
function Sheet9({ photos, open, dateStamp }: { photos: Photo[]; open: (photo: Photo) => void; dateStamp?: boolean }) {
  return (
    <div className="photo-grid">
      {photos.map((photo) => (
        <button key={photo.id} type="button" className="print" aria-label={label(photo)} onClick={() => open(photo)}>
          <span className="shot" data-date={dateStamp ? stampText(photo.taken_on) : undefined}><img decoding="async" loading="lazy" src={photo.image_url} alt={photo.caption} draggable={false} /></span>
          <span className="print-caption">{photo.caption}</span>
        </button>
      ))}
    </div>
  );
}

function Zine({ ordered, next, open, dateStamp }: ViewProps) {
  return (
    <div className="zine">
      {ordered.slice(0, 3).map((photo, i) => (
        <motion.button
          key={photo.id}
          type="button"
          className={`plate plate-${i}`}
          aria-label={label(photo)}
          layout
          drag={i === 0 && ordered.length > 1 ? "x" : false}
          dragSnapToOrigin
          dragElastic={0.5}
          onDragEnd={(_: unknown, info: PanInfo) => flicked(info) && next()}
          onTap={() => open(photo)}
        >
          <span className="shot cut" data-date={dateStamp ? stampText(photo.taken_on) : undefined}><img decoding="sync" src={photo.image_url} alt={photo.caption} draggable={false} /></span>
          <span className="plate-line">
            <span className="plate-no">{String(photo.position + 4).padStart(2, "0")}</span>
            <span className="caption">{photo.caption}</span>
          </span>
        </motion.button>
      ))}
    </div>
  );
}

function Lightbox({ photos, index, setIndex, filter }: { photos: Photo[]; index: number | null; setIndex: (i: number | null) => void; filter: PhotoFilter }) {
  const photo = index === null ? null : photos[index];
  const step = (d: number) => index !== null && setIndex((index + d + photos.length) % photos.length);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIndex(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!photo) return null;
  return (
    <Overlay>
      <motion.div
        className={`lightbox filter-${filter}`}
        role="dialog"
        aria-modal="true"
        aria-label="Photo"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={() => setIndex(null)}
      >
        <motion.figure
          key={photo.id}
          className="polaroid big cut"
          initial={{ scale: 0.92, rotate: -3 }}
          animate={{ scale: 1, rotate: -1 }}
          onClick={(e: { stopPropagation: () => void }) => e.stopPropagation()}
        >
          <span className="shot"><img decoding="sync" src={photo.image_url} alt={photo.caption} /></span>
          <figcaption className="caption">{photo.caption}</figcaption>
        </motion.figure>
        <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
          {photos.length > 1 && <button type="button" onClick={() => step(-1)}>Previous</button>}
          <button type="button" autoFocus onClick={() => setIndex(null)}>Close</button>
          {photos.length > 1 && <button type="button" onClick={() => step(1)}>Next</button>}
        </div>
      </motion.div>
    </Overlay>
  );
}

export function Photos(props: Props) {
  const photos = [...props.photos].sort((a, b) => a.position - b.position).slice(0, MAX_PHOTOS);
  const [turn, setTurn] = useState(0);
  const [viewing, setViewing] = useState<number | null>(null);
  if (!photos.length) return null;

  const at = turn % photos.length;
  const ordered = [...photos.slice(at), ...photos.slice(0, at)];
  const view: ViewProps = {
    ...props,
    ordered,
    next: (step = 1) => setTurn((t) => (t + step) % photos.length),
    open: (p) => setViewing(photos.findIndex((x) => x.id === p.id)),
  };

  // The themed arrangements hold three; the rest wait in a row of prints below.
  let more = photos.length > 3;
  let body;
  if (props.layout === "grid") {
    more = false;
    body = <Sheet9 photos={photos} open={view.open} dateStamp={props.dateStamp} />;
  } else if (props.layout === "film_strip") {
    more = false;
    body = <div className="strip-wrap"><FilmStrip {...view} /></div>;
  } else if (props.theme === "tokyo_zine") {
    body = <Zine {...view} />;
  } else {
    body = <Pile {...view} />;
  }

  return (
    <section className={`photos filter-${props.filter}`} aria-label="Photos">
      {body}
      {more && (
        <div className="thumbs" aria-label={`All ${photos.length} photos`}>
          {photos.map((p) => (
            <button key={p.id} type="button" className="shot" aria-label={label(p)} onClick={() => view.open(p)}>
              <img decoding="async" loading="lazy" src={p.image_url} alt="" draggable={false} />
            </button>
          ))}
        </div>
      )}
      <Lightbox photos={photos} index={viewing} setIndex={setViewing} filter={props.filter} />
    </section>
  );
}

/**
 * Clean Y2K keeps every photo on the phone's screen. They slide on by themselves
 * until someone swipes or uses the phone's keys, and each one opens in full.
 */
export function CleanPhotos({ photos: all, filter, dateStamp }: { photos: Photo[]; filter: PhotoFilter; dateStamp?: boolean }) {
  const photos = [...all].sort((a, b) => a.position - b.position).slice(0, MAX_PHOTOS);
  const [viewing, setViewing] = useState<number | null>(null);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const count = photos.length;
  const current = Math.min(at, Math.max(0, count - 1));

  // Only the strip inside the phone moves, never the page around it.
  const go = (to: number) => {
    const el = screen.current;
    if (el) el.scrollTo({ left: ((to + count) % count) * el.clientWidth, behavior: "smooth" });
  };
  const shown = () => {
    const el = screen.current;
    return el?.clientWidth ? Math.round(el.scrollLeft / el.clientWidth) : 0;
  };

  useEffect(() => {
    if (count < 2 || held || viewing !== null) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) go(shown() + 1);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [count, held, viewing]);

  if (!count) return null;
  const press = (step: number) => {
    setHeld(true);
    go(shown() + step);
  };
  return (
    <section className={`photos filter-${filter}`} aria-label="Photos">
      <div className="clean-print">
        <div className="phone-screen" ref={screen} onScroll={() => setAt(shown())} onPointerDown={() => setHeld(true)} onWheel={() => setHeld(true)} onFocus={() => setHeld(true)}>
          {photos.map((photo, i) => (
            <button key={photo.id} type="button" className="slide" aria-label={label(photo)} onClick={() => setViewing(i)}>
              <span className="shot" data-date={dateStamp ? stampText(photo.taken_on) : undefined}><img decoding="async" loading={i < 2 ? "eager" : "lazy"} src={photo.image_url} alt={photo.caption} draggable={false} /></span>
            </button>
          ))}
        </div>
        <p className="caption">{photos[current].caption || (count > 1 ? `${current + 1} of ${count}` : "")}</p>
        {count > 1 && (
          <div className="phone-dots" aria-hidden="true">
            {photos.map((photo, i) => <i key={photo.id} className={i === current ? "on" : undefined} />)}
          </div>
        )}
        <div className="phone-keys">
          <button type="button" className="key-side" aria-label="Previous photo" disabled={count < 2} onClick={() => press(-1)}>‹</button>
          <button type="button" className="key-ok" aria-label="Open this photo" onClick={() => setViewing(current)}>ok</button>
          <button type="button" className="key-side" aria-label="Next photo" disabled={count < 2} onClick={() => press(1)}>›</button>
        </div>
      </div>
      <Lightbox photos={photos} index={viewing} setIndex={setViewing} filter={filter} />
    </section>
  );
}
