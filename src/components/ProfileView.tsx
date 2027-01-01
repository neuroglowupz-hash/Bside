"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Art } from "./Art";
import { Birthday } from "./Birthday";
import { Links } from "./Links";
import { pageLinks } from "@/lib/links";
import { PaperPlane, VisitorCounter } from "./Planes";
import { Quiz } from "./Quiz";
import { cleanQuiz } from "@/lib/quiz";
import { RightNow } from "./RightNow";
import { PhotoRoll } from "./PhotoRoll";
import { CleanPhotos, Photos } from "./Photos";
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
  y2k_daisy: ["links", "song", "photos", "now", "quiz", "wall", "roll"],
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

export function ProfileView({ bundle, keep = true, folded = keep, quizFirst = false }: { bundle: ProfileBundle; keep?: boolean; folded?: boolean; quizFirst?: boolean }) {
  const { profile, photos, entries } = bundle;
  const { theme, stickers } = profile;
  const quiz = cleanQuiz(bundle.quiz);
  const first = quizFirst && !!quiz;
  const day = useToday(profile.timezone, { weekday: "long", day: "numeric", month: "long" });
  const month = useToday(profile.timezone, { month: "long", year: "numeric" });
  const [shared, setShared] = useState("");
  // Clean Y2K keeps the first screen quiet. The editor's scaled preview starts opened, so every part can be reached.
  const [more, setMore] = useState(!folded);
  const root = `profile-${profile.username}`;
  const [send, setSend] = useState("");
  // The same sample can be on screen twice, so the wall is found inside this copy and not by id.
  const box = useRef<HTMLDivElement>(null);
  // The page's address is only known once it is on screen.
  useEffect(() => {
    setSend(whatsapp(`Have a look at @${profile.username}'s page: ${pageLink(profile.username)}`));
  }, [profile.username]);

  // A note under the share button goes away on its own.
  useEffect(() => {
    if (!shared) return;
    const gone = window.setTimeout(() => setShared(""), 6000);
    return () => window.clearTimeout(gone);
  }, [shared]);

  async function share() {
    // The studio's preview is not a page anyone can open yet.
    if (!keep) return setShared("Works on your live page");
    const url = pageLink(profile.username);
    try {
      if (navigator.share) return await navigator.share({ title: `@${profile.username} on bside`, url });
    } catch (error) {
      // They closed the share sheet: nothing more to do.
      if (error instanceof Error && error.name === "AbortError") return;
      // Not allowed here: copy the link instead.
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared("Link copied");
    } catch {
      setShared(`Copy your link: ${url.replace(/^https?:\/\/(www\.)?/, "")}`);
    }
  }

  const toWall = () => box.current?.querySelector(".wall")?.scrollIntoView({ behavior: "smooth", block: "start" });
  const sign = () => {
    if (theme !== "y2k_daisy" || more) return toWall();
    setMore(true);
    // The wall has to be on screen before it can be scrolled to.
    window.setTimeout(toWall, 60);
  };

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
        <SongCard song={profile.pinned_song} merged={theme === "y2k_daisy"} />
      </div>
    ) : keep ? null : <div key="song" className="song-wrap"><BlankTape /></div>,
    links: (
      <div key="links" className="links-part">
        {pageLinks(profile).length > 0 && theme === "tokyo_zine" && <h2 className="section-title">Also in this issue</h2>}
        <Links profile={profile} keep={keep} buttons={theme === "y2k_daisy"} />
      </div>
    ),
    now: <RightNow key="now" now={profile.right_now} />,
    quiz: <Quiz key="quiz" profile={profile} quiz={bundle.quiz} scores={bundle.scores ?? []} keep={keep} />,
    wall: <Wall key="wall" profile={profile} entries={entries} sealed={bundle.sealed} theme={theme} keep={keep} />,
    roll: <PhotoRoll key="roll" profile={profile} roll={bundle.roll} developing={bundle.developing} keep={keep} />,
  };

  const place = (part: Part) => (
    <div key={part} className="slot-part" style={{ order: first && part === "quiz" ? 1 : 10 + ORDER[theme].indexOf(part) }}>{parts[part]}</div>
  );

  const footer = (
    <div className="page-end">
      <VisitorCounter profile={profile} start={bundle.counts} keep={keep} />

      {keep && profile.id !== "sample-kai" && <ReportPage profile={profile} />}

      <footer className="made">
        {theme === "tokyo_zine" && <Art svg={barcode()} className="barcode" />}
        <a href="/">made on mybside.in · claim your page →</a>
        <p className="privacy-line">Visits note the device, browser, country and referring site. No IP address or name is saved.</p>
      </footer>
    </div>
  );

  if (theme === "y2k_daisy") {
    const filter = profile.photo_filter ?? (profile.analog_filter ? "warm" : "none");
    const extra = [
      entries.length ? `${entries.length} ${entries.length === 1 ? "note" : "notes"}` : "",
      quiz && !first ? "a quiz" : "",
    ].filter(Boolean);
    const inside = extra.length > 1 ? `${extra.slice(0, -1).join(", ")} and ${extra[extra.length - 1]}` : extra[0] ?? "Notes and more";
    const name = (profile.display_name || profile.username).split(/\s+/)[0];
    const rest = (part: Part) => <div key={part} className="slot-part">{parts[part]}</div>;
    return (
      <div className="profile p-y2k_daisy" id={root} ref={box}>
        <div className="clean-top">
          <span>mybside.in/{profile.username}</span>
          <button type="button" className="clean-share" aria-label="Share this page" onClick={share}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 15V4" />
              <path d="M7.5 8.5 12 4l4.5 4.5" />
              <path d="M5 13v6h14v-6" />
            </svg>
          </button>
        </div>
        {shared && <p className="clean-shared" role="status">{shared}</p>}
        <ProfileHeader profile={profile} />
        <Birthday profile={profile} />
        {/* Someone who followed a quiz link gets the quiz before anything else. */}
        {first && <div className="quiz-first">{parts.quiz}</div>}
        {/* Links are what most people come for, so they sit right under the name. */}
        {parts.links}
        {parts.song}
        <div className="collage">
          <CleanPhotos photos={photos} filter={filter} dateStamp={profile.date_stamp} />
        </div>
        <div className="clean-actions">
          <button type="button" className="stamp-button" onClick={sign}>Leave {name} a note</button>
          <button type="button" className="clean-more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Show less" : inside}</button>
        </div>

        <div className="clean-rest" hidden={!more}>
          {(["now", "quiz", "wall", "roll"] as Part[]).filter((part) => !(first && part === "quiz")).map(rest)}
          <PaperPlane profile={profile} start={bundle.counts} keep={keep} />
          {keep && send && <a className="paper-button clean-send" href={send} target="_blank" rel="noopener noreferrer">Send this page on WhatsApp</a>}
        </div>
        {footer}
      </div>
    );
  }

  return (
    <div className={`profile p-${theme}`} id={root} ref={box}>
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
        {footer}
      </div>
    </div>
  );
}
