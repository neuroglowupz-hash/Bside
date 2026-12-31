"use client";

import { useEffect, useRef, useState } from "react";
import { safeUrl } from "@/lib/safety";
import { readPinnedLink } from "@/lib/songs";
import type { PinnedSong } from "@/lib/types";

const WHERE = { spotify: "Open in Spotify", youtube: "Open in YouTube", apple: "Open in Apple Music", instagram: "Open on Instagram" };

/** A compact cassette with the song written on its label. */
function Tape({ title, artist, art }: { title: string; artist: string; art?: string | null }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [art]);
  return (
    <span className="cassette">
      <span className="tape-label">
        <span className="tape-words">
          <span className="song-title">{title}</span>
          <span className="song-artist">{artist}</span>
        </span>
        {art && !broken && <img className="tape-art" decoding="sync" src={art} alt="" onError={() => setBroken(true)} />}
        <span className="tape-window" aria-hidden="true">
          <span className="reel" />
          <span className="ribbon" />
          <span className="reel" />
        </span>
      </span>
      <span className="tape-foot" aria-hidden="true"><i /><i /><i /><i /></span>
    </span>
  );
}

function Body({ song }: { song: PinnedSong }) {
  return <Tape title={song.title || "Untitled"} artist={song.artist} art={song.art} />;
}

/** Holds the song's place in the editor until one is chosen. */
export function BlankTape() {
  return (
    <div className="song empty">
      <Tape title="No song yet" artist="Pick one under Song" />
    </div>
  );
}

export function SongCard({ song }: { song: PinnedSong }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [embed, setEmbed] = useState(false);
  // Spotify, YouTube and Instagram players load on the real site only, after a tap.
  const [canEmbed, setCanEmbed] = useState(false);
  useEffect(() => {
    setCanEmbed(!document.documentElement.dataset.noembed);
  }, []);
  useEffect(() => {
    setPlaying(false);
    setFailed(false);
    setEmbed(false);
  }, [song.url]);

  if (song.file) {
    if (!/^(blob:|https:)/.test(song.url)) return null;
    const toggle = () => {
      const player = audio.current;
      if (!player) return;
      if (playing) return player.pause();
      player.play()?.catch(() => setFailed(true));
    };
    return (
      <div className={`song ${playing ? "spinning" : ""}`}>
        <Body song={song} />
        <div className="song-line">
          <span className="song-where">{failed ? "This browser could not play that file" : playing ? "Playing" : "Tap to play"}</span>
          <button type="button" className={playing ? "play pause" : "play"} aria-label={playing ? "Pause the song" : "Play the song"} onClick={toggle} />
        </div>
        <audio ref={audio} src={song.url} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => setFailed(true)} />
      </div>
    );
  }

  const href = safeUrl(song.url);
  if (!href) return null;
  const link = readPinnedLink(href);
  const where = link ? WHERE[link.source] : "Open the link";
  return (
    <div className="song-stack">
      <a className="song" href={href} target="_blank" rel="noopener noreferrer">
        <Body song={song} />
        <span className="song-line">
          <span className="song-where">{where}</span>
          <span className="play" aria-hidden="true" />
        </span>
      </a>
      {canEmbed && link?.embed && (
        embed
          ? <iframe className={`player ${link.source}`} src={link.embed} title={`${song.title} player`} allow="autoplay; encrypted-media" />
          : <button type="button" className="play-here" onClick={() => setEmbed(true)}>{link.source === "instagram" ? "Show it here" : "Play it here"}</button>
      )}
    </div>
  );
}
