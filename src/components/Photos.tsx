"use client";

import { useEffect, useState } from "react";
import { motion, type PanInfo } from "framer-motion";
import { Art } from "./Art";
import { Overlay } from "./Overlay";
import { clothespin, satinBow } from "@/lib/art";
import type { Photo, PhotoLayout, StickerId, ThemeId } from "@/lib/types";

interface Props {
  photos: Photo[];
  layout: PhotoLayout;
  theme: ThemeId;
  filter: boolean;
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
  const places = (hanging ? PEGGED : PLACES)[ordered.length - 1];
  return (
    <div className={`pile pile-${ordered.length}`}>
      {hanging && <div className="rope rope-photos" aria-hidden="true" />}
      {ordered.map((photo, i) => (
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
  return (
    <motion.div
      className="strip cut"
      drag={ordered.length > 1 ? "x" : false}
      dragSnapToOrigin
      dragElastic={0.35}
      onDragEnd={(_: unknown, info: PanInfo) => flicked(info) && next()}
    >
      {ordered.map((photo, i) => (
        <motion.button key={photo.id} type="button" className="frame" aria-label={label(photo)} layout onTap={() => open(photo)}>
          <span className="shot" data-date={dateStamp ? stampText(photo.taken_on) : undefined}><img decoding="sync" src={photo.image_url} alt={photo.caption} draggable={false} /></span>
          <span className="edge">
            <span>{photo.caption}</span>
            <span>{i + 1}A</span>
          </span>
        </motion.button>
      ))}
    </motion.div>
  );
}

function FlipPhone({ ordered, next, open, stickers, dateStamp }: ViewProps) {
  const photo = ordered[0];
  return (
    <div className="phone cut">
      {stickers.includes("satin_bow") && <Art svg={satinBow("#e79bb0", "#b8607a", "#ffd3de")} className="phone-bow" />}
      <div className="lid">
        <span className="speaker" />
        <motion.button
          type="button"
          className="screen"
          aria-label={label(photo)}
          drag={ordered.length > 1 ? "x" : false}
          dragSnapToOrigin
          dragElastic={0.25}
          onDragEnd={(_: unknown, info: PanInfo) => flicked(info) && next()}
          onTap={() => open(photo)}
        >
          <span className="shot" data-date={dateStamp ? stampText(photo.taken_on) : undefined}><img decoding="sync" src={photo.image_url} alt={photo.caption} draggable={false} /></span>
          <span className="screen-caption">{photo.caption}</span>
        </motion.button>
      </div>
      <div className="hinge" />
      <div className="keys">
        <button type="button" className="soft" onClick={() => next(ordered.length - 1)} aria-label="Previous photo">‹</button>
        <button type="button" className="ok" onClick={() => open(photo)} aria-label="Open photo">ok</button>
        <button type="button" className="soft" onClick={() => next()} aria-label="Next photo">›</button>
        {["1", "2 abc", "3 def", "4 ghi", "5 jkl", "6 mno", "7 pqrs", "8 tuv", "9 wxyz", "* +", "0", "#"].map((k) => (
          <span key={k} className="key" aria-hidden="true">{k}</span>
        ))}
      </div>
    </div>
  );
}

function Zine({ ordered, next, open, dateStamp }: ViewProps) {
  return (
    <div className="zine">
      {ordered.map((photo, i) => (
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

function Lightbox({ photos, index, setIndex, warm }: { photos: Photo[]; index: number | null; setIndex: (i: number | null) => void; warm: boolean }) {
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
        className={`lightbox ${warm ? "warm" : ""}`}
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
  const photos = [...props.photos].sort((a, b) => a.position - b.position).slice(0, 3);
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

  let body;
  if (props.theme === "y2k_daisy") {
    body = (
      <div className={`desk layout-${props.layout}`}>
        <FlipPhone {...view} />
        {props.layout === "film_strip" ? (
          <FilmStrip {...view} />
        ) : (
          <div className="snaps">
            {ordered.slice(1).map((p) => (
              <motion.button key={p.id} type="button" className="polaroid mini cut" aria-label={label(p)} layout onTap={() => view.open(p)}>
                <span className="tape" />
                <span className="shot" data-date={props.dateStamp ? stampText(p.taken_on) : undefined}><img decoding="sync" src={p.image_url} alt={p.caption} draggable={false} /></span>
                <span className="caption">{p.caption}</span>
              </motion.button>
            ))}
          </div>
        )}
      </div>
    );
  } else if (props.layout === "film_strip") {
    body = <div className="strip-wrap"><FilmStrip {...view} /></div>;
  } else if (props.theme === "tokyo_zine") {
    body = <Zine {...view} />;
  } else {
    body = <Pile {...view} />;
  }

  return (
    <section className={`photos ${props.filter ? "warm" : ""}`} aria-label="Photos">
      {body}
      <Lightbox photos={photos} index={viewing} setIndex={setViewing} warm={props.filter} />
    </section>
  );
}
