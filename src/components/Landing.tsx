"use client";

import { useState } from "react";
import { ClaimBar } from "./ClaimBar";
import { PixelIcon } from "./PixelIcon";
import { ProfileView } from "./ProfileView";
import { Sheet } from "./Sheet";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { sampleBundle } from "@/lib/sample";
import type { ThemeId } from "@/lib/types";

const PARTS = [
  { icon: "photo", name: "Photos", text: "Up to nine, as Polaroids, a film strip or a grid." },
  { icon: "song", name: "A song", text: "Search by name or paste a link." },
  { icon: "wall", name: "A wall", text: "Friends leave notes and doodles. You choose what stays." },
  { icon: "quiz", name: "A quiz", text: "Find out who knows you best." },
] as const;

export function Landing() {
  const [theme, setTheme] = useState<ThemeId>("open_journal");
  // The sample shows without stickers, so the front page stays calm.
  const sample = sampleBundle(theme);
  const plain = { ...sample, profile: { ...sample.profile, stickers: [] } };
  return (
    <main className="land">
      <section className="land-window">
        <picture className="land-scene">
          <source media="(max-width: 699px)" srcSet="/art/roof-tall.png" />
          <img src="/art/roof-wide.png" alt="" />
        </picture>
        <nav className="land-nav">
          <a className="brand" href="/"><PixelIcon name="logo" />bside</a>
          <a href="/login">Log in</a>
          <a className="px-button light" href="/signup">Sign up</a>
        </nav>
        <div className="land-head">
          <h1>Your photos.<br />Your song.<br />Your page.</h1>
          <p>Make it in a minute, then let friends sign your wall.</p>
        </div>
        <div className="land-claim">
          <ClaimBar />
          <p className="land-skip">No account needed. <a href="/edit">Start without a name</a></p>
        </div>
      </section>

      <section className="land-dark">
        <h2>What goes on your page</h2>
        <ul className="land-cards">
          {PARTS.map((part) => (
            <li key={part.name}>
              <PixelIcon name={part.icon} />
              <h3>{part.name}</h3>
              <p>{part.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="land-sample">
        <div className="land-sample-copy">
          <h2>See a sample page</h2>
          <p>Kai is made up. Pick a look and try the photos, the song and the wall.</p>
          <ThemeSwitcher value={theme} onChange={setTheme} />
        </div>
        <div className="land-phone">
          <Sheet key={theme} theme={theme} className="embedded">
            <ProfileView bundle={plain} />
          </Sheet>
        </div>
      </section>

      <section className="land-end">
        <h2>Get your name</h2>
        <p>mybside.in/yourname is free until someone takes it.</p>
        <a className="px-button" href="/edit">Make my page</a>
        <img src="/art/globe.png" alt="" loading="lazy" />
      </section>
    </main>
  );
}
