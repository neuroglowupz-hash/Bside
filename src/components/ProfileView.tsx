"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Art } from "./Art";
import { Birthday } from "./Birthday";
import { Links } from "./Links";
import { PaperPlane, VisitorCounter } from "./Planes";
import { Quiz } from "./Quiz";
import { RightNow } from "./RightNow";
import { PhotoRoll } from "./PhotoRoll";
import { Photos } from "./Photos";
import { ReportPage } from "./ReportPage";
import { ProfileHeader } from "./ProfileHeader";
import { BlankTape, SongCard } from "./SongCard";
import { Wall } from "./Wall";
import { pageLink, whatsapp } from "@/lib/site";
import { barcode, cherryCharm, clothespin, clover, goldStar, heartCharm, paperStar, plumeria, waxSeal } from "@/lib/art";
import type { ProfileBundle, ThemeId } from "@/lib/types";

type Part = "photos" | "song" | "links" | "wall" | "roll" | "now" | "quiz";

/** On a wide screen these sit in the left column, and the rest on the right. */
const LEFT: Part[] = ["photos", "now", "song", "links"];

/** Each theme lays the page out its own way. */
const ORDER: Record<ThemeId, Part[]> = {
  open_journal: ["photos", "now", "song", "quiz", "wall", "roll", "links"],
  summer_clothesline: ["photos", "links", "now", "song", "quiz", "roll", "wall"],
  y2k_daisy: ["photos", "song", "now", "links", "quiz", "roll", "wall"],
  tokyo_zine: ["photos", "now", "wall", "quiz", "song", "roll", "links"],
};

/** Today, as written at the top of a journal page or on a magazine cover. */
function useToday(timeZone: string, options: Intl.DateTimeFormatOptions) {
  const [today, setToday] = useState("");
  useEffect(() => {
    try {
      setToday(new Intl.DateTimeFormat("en-GB", { ...options, timeZone }).format(new Date()));
    } catch {
      setToday(new Intl.DateTimeFormat("en-GB", options).format(new Date()));
    }
  }, [timeZone]);
  return today;
}

export function ProfileView({ bundle, keep = true }: { bundle: ProfileBundle; keep?: boolean }) {
  const { profile, photos, entries } = bundle;
  const { theme, stickers } = profile;
  const day = useToday(profile.timezone, { weekday: "long", day: "numeric", month: "long" });
  const month = useToday(profile.timezone, { month: "long", year: "numeric" });
  const [shared, setShared] = useState("");
  const root = `profile-${profile.username}`;
  const [send, setSend] = useState("");
  // The page's address is only known once it is on screen.
  useEffect(() => {
    setSend(whatsapp(`Have a look at @${profile.username}'s page: ${pageLink(profile.username)}`));
  }, [profile.username]);

  async function share() {
    // The studio's preview is not a page anyone can open yet.
    if (!keep) return setShared("Works on your live page");
    const url = pageLink(profile.username);
    try {
      if (navigator.share) return await navigator.share({ title: `@${profile.username} on bside`, url });
    } catch {
      // Closed, or not allowed here: copy the link instead.
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared("Link copied");
    } catch {
      setShared(url);
    }
  }

  const sign = () => document.getElementById(root)?.querySelector(".wall")?.scrollIntoView({ behavior: "smooth", block: "start" });

  const parts: Record<Part, ReactNode> = {
    photos: (
      <div key="photos" className="collage">
        {stickers.includes("gold_star") && <Art svg={goldStar()} className="stick stick-gold" />}
        {stickers.includes("plumeria") && <Art svg={plumeria()} className="stick stick-plumeria" />}
        {stickers.includes("paper_stars") && (
          <>
            <Art svg={paperStar()} className="stick stick-star-a" />
            <Art svg={paperStar("#f2c76b")} className="stick stick-star-b" />
          </>
        )}
        {theme === "open_journal" && photos.length > 0 && <Art svg={clover()} className="stick stick-clover" />}
        {photos.length > 0 ? (
          <Photos photos={photos} layout={profile.photo_layout} theme={theme} filter={profile.photo_filter ?? (profile.analog_filter ? "warm" : "none")} stickers={stickers} dateStamp={profile.date_stamp} />
        ) : (
          <div className="no-photos cut">
            <span className="tape" />
            <span className="blank-shot" />
            <span className="caption">no photos yet</span>
          </div>
        )}
      </div>
    ),
    song: profile.pinned_song ? (
      <div key="song" className="song-wrap">
        {theme === "open_journal" && stickers.includes("wax_seal") && <Art svg={waxSeal("#8a4b3a")} className="song-seal" />}
        <SongCard song={profile.pinned_song} />
      </div>
    ) : keep ? null : <div key="song" className="song-wrap"><BlankTape /></div>,
    links: (
      <div key="links" className="links-part">
        {Object.values(profile.socials).some(Boolean) && theme === "tokyo_zine" && <h2 className="section-title">Also in this issue</h2>}
        <Links socials={profile.socials} />
      </div>
    ),
    now: <RightNow key="now" now={profile.right_now} />,
    quiz: <Quiz key="quiz" profile={profile} quiz={bundle.quiz} scores={bundle.scores ?? []} keep={keep} />,
    wall: <Wall key="wall" profile={profile} entries={entries} sealed={bundle.sealed} theme={theme} keep={keep} />,
    roll: <PhotoRoll key="roll" profile={profile} roll={bundle.roll} developing={bundle.developing} keep={keep} />,
  };

  const place = (part: Part) => (
    <div key={part} className="slot-part" style={{ order: 10 + ORDER[theme].indexOf(part) }}>{parts[part]}</div>
  );

  return (
    <div className={`profile p-${theme}`} id={root}>
      {theme === "open_journal" && <p className="journal-date">{day}</p>}
      {theme === "tokyo_zine" && (
        <p className="masthead">
          <span className="masthead-name">bside</span>
          <span>{month}</span>
        </p>
      )}
      {/* On a phone these two wrappers disappear and "order" keeps each theme's own running order. */}
      <div className="col">
        {theme === "open_journal" && (
          <div className="ticket-to cut" aria-hidden="true">
            <div><span>Ticket to anywhere</span><small>no. 0214</small></div>
          </div>
        )}
        <ProfileHeader profile={profile} />

        <Birthday profile={profile} />

        <div className="quick">
          <button type="button" className="stamp-button" onClick={sign}>Sign the wall</button>
          <button type="button" className="paper-button" onClick={share}>{shared || "Share page"}</button>
          {keep && send && <a className="paper-button" href={send} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
        </div>

        <PaperPlane profile={profile} start={bundle.counts} keep={keep} />

        {theme === "summer_clothesline" && (
          <div className="charm-line" aria-hidden="true">
            <div className="rope" />
            <span className="charm c1"><Art svg={clothespin()} className="pin" /><Art svg={heartCharm()} /></span>
            <span className="charm c2"><Art svg={clothespin()} className="pin" /><Art svg={cherryCharm()} /></span>
            <span className="charm c3"><Art svg={clothespin()} className="pin" /><Art svg={heartCharm()} /></span>
          </div>
        )}
        {ORDER[theme].filter((part) => LEFT.includes(part)).map(place)}
      </div>

      <div className="col">
        {ORDER[theme].filter((part) => !LEFT.includes(part)).map(place)}
        <div className="page-end">
          <VisitorCounter profile={profile} start={bundle.counts} keep={keep} />

          {keep && profile.id !== "sample-kai" && <ReportPage profile={profile} />}

          <footer className="made">
            {theme === "tokyo_zine" && <Art svg={barcode()} className="barcode" />}
            <a href="/">made on mybside.in · claim your page →</a>
          </footer>
        </div>
      </div>
    </div>
  );
}
