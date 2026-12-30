"use client";

import { useEffect, useRef, useState } from "react";
import { safeUrl } from "@/lib/safety";
import { readPinnedLink } from "@/lib/songs";
import type { PinnedSong } from "@/lib/types";

const WHERE = { spotify: "Open in Spotify", youtube: "Open in YouTube", apple: "Open in Apple Music", instagram: "Open on Instagram" };

function Body({ song, note }: { song: PinnedSong; note: string }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [song.art]);
  return (
    <>
      <span className="sleeve">
        <span className="disc" />
        <span className="cover">{song.art && !broken && <img decoding="sync" src={song.art} alt="" onError={() => setBroken(true)} />}</span>
      </span>
      <span className="song-text">
        <span className="song-title">{song.title || "Untitled"}</span>
        <span className="song-artist">{song.artist}</span>
        <span className="tracks" aria-hidden="true">
          {[10, 18, 8, 22, 14, 24, 11, 19, 9, 16, 21, 12, 17, 8, 14].map((h, i) => (
            <i key={i} style={{ height: h }} />
          ))}
        </span>
        <span className="song-where">{note}</span>
      </span>
    </>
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
      <div className={`song cut ${playing ? "spinning" : ""}`}>
        <Body song={song} note={failed ? "This browser could not play that file" : playing ? "Playing" : "Tap to play"} />
        <button type="button" className={playing ? "play pause" : "play"} aria-label={playing ? "Pause the song" : "Play the song"} onClick={toggle} />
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
      <a className="song cut" href={href} target="_blank" rel="noopener noreferrer">
        <Body song={song} note={where} />
        <span className="play" aria-hidden="true" />
      </a>
      {canEmbed && link?.embed && (
        embed
          ? <iframe className={`player ${link.source}`} src={link.embed} title={`${song.title} player`} allow="autoplay; encrypted-media" />
          : <button type="button" className="play-here" onClick={() => setEmbed(true)}>{link.source === "instagram" ? "Show it here" : "Play it here"}</button>
      )}
    </div>
  );
}
