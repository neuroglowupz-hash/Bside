"use client";

import { useState } from "react";
import { Art } from "./Art";
import { ClaimBar } from "./ClaimBar";
import { ProfileView } from "./ProfileView";
import { Sheet, Stage } from "./Sheet";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { paperStar, postageStamp, satinBow } from "@/lib/art";
import { sampleBundle, samplePhotos } from "@/lib/sample";
import type { ThemeId } from "@/lib/types";

export function Landing() {
  const [theme, setTheme] = useState<ThemeId>("open_journal");
  return (
    <Stage theme="open_journal">
      <div className="landing">
        <p className="wordmark">bside</p>
        <div className="hero-collage" aria-hidden="true">
          <Art svg={satinBow()} className="hero-bow" />
          <div className="hero-strip cut">
            {samplePhotos.map((p) => (
              <span key={p.id} className="shot"><img decoding="sync" src={p.image_url} alt="" /></span>
            ))}
          </div>
          <div className="hero-note cut"><span className="tape" />side B is where the good songs hide</div>
          <Art svg={postageStamp()} className="hero-stamp" />
          <Art svg={paperStar()} className="hero-star s1" />
          <Art svg={paperStar("#6b7a3a")} className="hero-star s2" />
          <Art svg={paperStar("#f2c76b")} className="hero-star s3" />
        </div>

        <h1>Your nostalgic <span className="nowrap">B-side.</span></h1>
        <p className="lede">A living digital scrapbook for your favorite memories, pinned song, and a paper wall your friends can sign.</p>
        <ClaimBar />
        <p className="try-first">
          No account and no password. Build your page, then publish it.
          <a className="paper-button" href="/edit">Start building</a>
        </p>

        <ul className="perks">
          <li className="cut"><strong>Friendship quiz</strong> Who knows you best? Friends play once and share their score.</li>
          <li className="cut"><strong>Slam book</strong> The school classic: your friends fill in the blanks about you.</li>
          <li className="cut"><strong>Time capsule</strong> Friends seal notes that open on the day you pick.</li>
          <li className="cut"><strong>Question of the week</strong> Ask one, and watch the answers land on your wall.</li>
          <li className="cut"><strong>Friends&rsquo; roll</strong> They add photos that develop overnight, once you say yes.</li>
          <li className="cut"><strong>Story cards</strong> Turn any note into a story with your link on it.</li>
        </ul>

        <div className="peek">
          <h2>Flip through @kai&rsquo;s page</h2>
          <p>Flick the photos, play the song, sign the wall. No login.</p>
          <ThemeSwitcher value={theme} onChange={setTheme} />
          <Sheet key={theme} theme={theme} className="embedded">
            <ProfileView bundle={sampleBundle(theme)} />
          </Sheet>
        </div>
      </div>
    </Stage>
  );
}
