"use client";

import { useMemo, useState } from "react";
import { Reorder, useDragControls } from "framer-motion";
import { LinkIcon } from "@/components/LinkIcon";
import { kindOf, linkDetail, linkKind, MAX_LINKS, newLinkId, pageLinks, QUICK, quickLink, readPaste, type Made, type Quick } from "@/lib/links";
import type { LinkItem, Profile } from "@/lib/types";

interface Props {
  profile: Profile;
  /** Taps on each button so far, seen by the owner only. */
  taps?: Record<string, number>;
  /** True once the page is online, when taps can happen. */
  live: boolean;
  set: (patch: Partial<Profile>) => void;
}

export function LinksEditor({ profile, taps, live, set }: Props) {
  // Dragging follows each row by the object itself, so the saved objects are handed on unchanged.
  const old = useMemo<LinkItem[]>(() => pageLinks({ links: [], socials: profile.socials }).map(({ href: _, ...l }) => l), [profile.socials]);
  const links = profile.links?.length ? profile.links : old;
  const [text, setText] = useState("");
  const [quick, setQuick] = useState<Quick | null>(null);
  const [choices, setChoices] = useState<Made[]>([]);
  const [message, setMessage] = useState("");
  const asked = QUICK.find((q) => q.id === quick);
  const total = links.reduce((sum, l) => sum + (taps?.[l.id] ?? 0), 0);

  // Once the list is edited it is kept as buttons, and the old fixed links are retired.
  const save = (next: LinkItem[]) => set({ links: next, socials: {} });

  const add = (made: Made) => {
    if (links.length >= MAX_LINKS) return setMessage(`A page holds ${MAX_LINKS} links. Remove one first.`);
    if (made.url.length > 500) return setMessage("That link is too long. Use a shorter one.");
    save([...links, { id: newLinkId(), title: made.title, url: made.url }]);
    setText("");
    setQuick(null);
    setChoices([]);
    setMessage(`Added: ${made.title}.`);
  };

  const submit = (value: string) => {
    if (!value.trim()) return;
    if (quick) {
      const made = quickLink(quick, value);
      return typeof made === "string" ? setMessage(made) : add(made);
    }
    const found = readPaste(value);
    if (found.length === 1) return add(found[0]);
    setChoices(found);
    setMessage(found.length ? "What should this button do?" : "Paste a link, a phone number with +, an email, @name or an address.");
  };

  const pickQuick = (id: Quick) => {
    setQuick(quick === id ? null : id);
    setText("");
    setChoices([]);
    setMessage("");
  };

  return (
    <>
      <section className="panel">
        <h2>Add a link</h2>
        <form className="paste-row" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
          <label className="field">{asked?.ask ?? "Paste a link, number, email or @name"}
            <input value={text} type={asked?.type === "tel" ? "tel" : "text"} inputMode={asked?.type === "email" ? "email" : asked?.type === "url" ? "url" : undefined}
              autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={600} placeholder={asked?.hint ?? "It names itself"}
              onChange={(e) => { setText(e.target.value); setChoices([]); setMessage(""); }}
              onPaste={(e) => {
                // Paste and done: a pasted thing that can only be one button is added at once.
                const pasted = e.clipboardData.getData("text");
                if (text || quick || readPaste(pasted).length !== 1) return;
                e.preventDefault();
                submit(pasted);
              }} />
          </label>
          <button type="submit" className="stamp-button" disabled={!text.trim()}>Add</button>
        </form>
        {choices.length > 1 && (
          <div className="chips" role="group" aria-label="Make it a">
            {choices.map((c) => <button key={c.url} type="button" onClick={() => add(c)}>{c.label}</button>)}
          </div>
        )}
        <p className="form-note" role="status">{message}</p>
        <div className="quick-add" role="group" aria-label="Everyday buttons">
          {QUICK.map((q) => (
            <button key={q.id} type="button" aria-pressed={quick === q.id} onClick={() => pickQuick(q.id)}>{q.name}</button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Your links</h2>
          <span className="hint">{live && total > 0 ? `${total} ${total === 1 ? "tap" : "taps"}` : `${links.length || "None yet"}`}</span>
        </div>
        {!links.length && <p className="hint">Add as many as you like. They show as big buttons at the top of your page.</p>}
        {links.length > 0 && (
          <Reorder.Group as="ul" axis="y" values={links} onReorder={save} className="link-rows">
            {links.map((l, i) => (
              <Row key={l.id} link={l} index={i} count={links.length} taps={live ? taps?.[l.id] ?? 0 : null}
                change={(patch) => save(links.map((x) => (x.id === l.id ? { ...x, ...patch } : x)))}
                remove={() => save(links.filter((x) => x.id !== l.id))}
                move={(step) => {
                  const next = [...links];
                  [next[i], next[i + step]] = [next[i + step], next[i]];
                  save(next);
                }} />
            ))}
          </Reorder.Group>
        )}
        {links.length > 1 && <p className="hint">Drag the dots to reorder.</p>}
      </section>
    </>
  );
}

interface RowProps {
  link: LinkItem;
  index: number;
  count: number;
  taps: number | null;
  change: (patch: Partial<LinkItem>) => void;
  remove: () => void;
  move: (step: -1 | 1) => void;
}

function Row({ link, index, count, taps, change, remove, move }: RowProps) {
  const drag = useDragControls();
  const kind = kindOf(linkKind(link.url));
  return (
    <Reorder.Item as="li" value={link} dragListener={false} dragControls={drag} className={`link-row tone-${kind.tone}`}>
      <button type="button" className="grip" aria-label={`Move ${link.title}. Use the arrow keys.`}
        onPointerDown={(e) => drag.start(e)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" && index > 0) { e.preventDefault(); move(-1); }
          if (e.key === "ArrowDown" && index < count - 1) { e.preventDefault(); move(1); }
        }}>
        <svg viewBox="0 0 12 20" width="12" height="20" fill="currentColor" aria-hidden="true">
          {[4, 10, 16].flatMap((y) => [3, 9].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
        </svg>
      </button>
      <span className="orb"><LinkIcon name={kind.icon} /></span>
      <span className="row-words">
        <input value={link.title} maxLength={40} aria-label={`Name of link ${index + 1}`} onChange={(e) => change({ title: e.target.value })} />
        <small>{linkDetail(link.url)}{taps !== null && ` · ${taps} ${taps === 1 ? "tap" : "taps"}`}</small>
      </span>
      <button type="button" className="row-remove" aria-label={`Remove ${link.title}`} onClick={remove}>×</button>
    </Reorder.Item>
  );
}
