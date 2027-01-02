"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ClaimBar } from "./ClaimBar";
import { Overlay } from "./Overlay";
import { PixelIcon } from "./PixelIcon";
import { ProfileView } from "./ProfileView";
import { Sheet } from "./Sheet";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { sampleBundle } from "@/lib/sample";
import type { ProfileBundle, ThemeId } from "@/lib/types";

const STEPS = [
  { icon: "logo", name: "Pick your name", text: "Your page lives at mybside.in/yourname." },
  { icon: "photo", name: "Add photos and a song", text: "Up to nine photos. Your song plays right on the page." },
  { icon: "wall", name: "Send your link", text: "Friends leave notes and take your quiz. You choose what stays." },
] as const;

const ANSWERS = [
  ["Is it free?", "Yes. Making and sharing a page costs nothing."],
  ["Do I need an account?", "No. You can make and publish a page without one."],
  ["Who can write on my wall?", "Anyone with your link. Notes show after you say yes, unless you turn that off."],
  ["Can I delete my page?", "Yes, from the editor, whenever you like."],
] as const;

/** The sample shows without stickers, so the front page stays calm. */
function plainSample(theme: ThemeId): ProfileBundle {
  const sample = sampleBundle(theme);
  return { ...sample, profile: { ...sample.profile, stickers: [] } };
}

/** The page at the top takes on the name being typed, so it looks like the visitor's own. */
function heroSample(name: string): ProfileBundle {
  const sample = plainSample("y2k_daisy");
  if (!name) return sample;
  return { ...sample, profile: { ...sample.profile, username: name, display_name: name, avatar_url: null } };
}

export function Landing() {
  const [theme, setTheme] = useState<ThemeId>("y2k_daisy");
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);
  const [away, setAway] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const hero = useMemo(() => heroSample(name), [name]);
  const sample = useMemo(() => plainSample(theme), [theme]);

  // A button follows the reader down the page while neither name box is on screen.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const seen = new Map<Element, boolean>();
    const watcher = new IntersectionObserver((entries) => {
      entries.forEach((entry) => seen.set(entry.target, entry.isIntersecting));
      setAway(![...seen.values()].some(Boolean));
    });
    [top.current, end.current].forEach((el) => el && watcher.observe(el));
    return () => watcher.disconnect();
  }, []);

  // The full sample also closes with Escape and with the phone's back button.
  useEffect(() => {
    if (!open) return;
    const back = () => setOpen(false);
    const key = (e: KeyboardEvent) => {
      // A photo or share box opened from the sample closes itself first.
      if (e.key === "Escape" && !document.querySelector(".lightbox, .modal")) window.history.back();
    };
    window.addEventListener("popstate", back);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("popstate", back);
      window.removeEventListener("keydown", key);
    };
  }, [open]);

  function openSample() {
    window.history.pushState({ sample: true }, "");
    setOpen(true);
  }

  function toName() {
    window.scrollTo({ top: 0, behavior: "smooth" });
    top.current?.querySelector("input")?.focus({ preventScroll: true });
  }

  return (
    <main className="land">
      <section className="land-window">
        <picture className="land-scene">
          <source media="(max-width: 699px)" srcSet="/art/light-roof-tall.png" />
          <img src="/art/light-roof-wide.png" alt="" />
        </picture>
        <nav className="land-nav">
          <a className="brand" href="/"><PixelIcon name="logo" />bside</a>
          <a href="/login">Log in</a>
        </nav>
        <div className="land-head">
          <h1>More than a<br />list of links.</h1>
          <p>A free page for your links, photos and a song, with a wall your friends can sign.</p>
          <div className="land-claim" ref={top}>
            <ClaimBar onName={setName} />
            <p className="land-skip">No account needed. <a href="/make">Make a friend quiz</a> or <a href="/edit">start without a name</a></p>
          </div>
        </div>
        <div className="hero-phone" aria-hidden="true" inert data-nosnippet>
          <Sheet theme="y2k_daisy" className="embedded">
            <ProfileView bundle={hero} keep={false} folded />
          </Sheet>
        </div>
      </section>

      <section className="land-dark">
        <h2>Make it in three steps</h2>
        <ol className="land-steps">
          {STEPS.map((step, i) => (
            <li key={step.name}>
              <span className="step-no" aria-hidden="true">{i + 1}</span>
              <div>
                <h3>{step.name}</h3>
                <p>{step.text}</p>
              </div>
              <PixelIcon name={step.icon} />
            </li>
          ))}
        </ol>
      </section>

      <section className="land-sample">
        <div className="land-sample-copy">
          <h2>Try a sample page</h2>
          <p>Kai is made up. Pick a look, then open the page and tap around.</p>
          <ThemeSwitcher value={theme} onChange={setTheme} />
        </div>
        <div className="land-phone">
          {/* A still picture here, so a thumb scrolling the page is never caught inside it. */}
          <div className="land-screen" aria-hidden="true" inert data-nosnippet>
            <Sheet key={theme} theme={theme} className="embedded">
              <ProfileView bundle={sample} keep={false} folded />
            </Sheet>
          </div>
          <button type="button" className="land-open" onClick={openSample}>
            <span className="px-button">Open Kai&rsquo;s page</span>
          </button>
        </div>
      </section>

      <section className="land-dark land-ask">
        <h2>Good to know</h2>
        <dl>
          {ANSWERS.map(([question, answer]) => (
            <div key={question}>
              <dt>{question}</dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="land-end">
        <h2>Get your name</h2>
        <p>Each name goes to one person.</p>
        <div className="land-claim" ref={end}>
          <ClaimBar />
        </div>
        <p className="land-links">
          <a href="/signup">Sign up with email</a>
          <a href="/login">Log in</a>
        </p>
        <p className="privacy-line">Visits to a page note the device, browser, country and referring site. No IP address or name is saved.</p>
        <img src="/art/light-globe.png" alt="" loading="lazy" />
      </section>

      {away && !open && (
        <div className="land-stick">
          <button type="button" className="px-button light" onClick={toName}>Get your name</button>
        </div>
      )}

      {open && (
        <Overlay>
          <div className="land-full" role="dialog" aria-modal="true" aria-label="Sample page">
            <div className="land-full-screen">
              <Sheet key={theme} theme={theme} className="embedded">
                <ProfileView bundle={sample} />
              </Sheet>
            </div>
            <button type="button" className="px-button light" autoFocus onClick={() => window.history.back()}>Close sample</button>
          </div>
        </Overlay>
      )}
    </main>
  );
}
