"use client";

import { useEffect, useState } from "react";
import { keepSongFile } from "@/lib/data";
import { MAX_SONG_BYTES, fromFileName, lookUpSong, readPinnedLink, searchSongs, splitSongText, type FoundSong } from "@/lib/songs";
import type { PinnedSong } from "@/lib/types";

const OPENS = { spotify: "Opens in Spotify", youtube: "Plays on your page with YouTube's player", apple: "Plays on your page with Apple's player", instagram: "Opens on Instagram" };

/** One box that searches by name or takes a pasted link, plus a file from the phone. */
export function SongPicker({ song, onChange }: { song: PinnedSong | null; onChange: (song: PinnedSong | null) => void }) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [matches, setMatches] = useState<FoundSong[]>([]);
  // Words to search for. Anything that looks like a link is read as one instead.
  const term = /https?:|www\.|\.com\//i.test(text) ? "" : text.trim();

  useEffect(() => {
    setMatches([]);
    if (term.length < 2) return;
    const stop = new AbortController();
    // Wait for the typing to stop: Apple allows about 20 searches a minute.
    const wait = setTimeout(async () => {
      setMessage("Searching…");
      try {
        const found = await searchSongs(term, stop.signal);
        if (stop.signal.aborted) return;
        setMatches(found);
        setMessage(found.length ? "Tap your song." : "No songs found. Try the film or singer's name too.");
      } catch {
        if (!stop.signal.aborted) setMessage("Search is not answering. Wait a minute, or paste a link.");
      }
    }, 700);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [term]);

  function choose(found: FoundSong) {
    onChange({ url: found.url, title: found.title, artist: found.artist, art: null });
    setText("");
    setMessage("Song added.");
    // Put the keyboard away so the song shows in the preview.
    (document.activeElement as HTMLElement | null)?.blur();
  }

  async function use(value: string) {
    const { link, title, artist } = splitSongText(value, readPinnedLink);
    if (!link) return setMessage(value.trim() ? "Paste a YouTube, Spotify, Instagram or Apple Music link." : "");
    const filled: PinnedSong = { url: link.url, title: title || link.label, artist, art: link.art };
    onChange(filled);
    setMessage(title ? "Song added." : "Link added. Type the song's name below.");
    // The live site can ask Spotify and YouTube for the real title and cover.
    const found = await lookUpSong(link.url);
    if (found) {
      onChange({ url: link.url, title: found.title || filled.title, artist: found.artist || artist, art: found.art || link.art });
      setMessage(found.artist || artist ? "Song filled in." : "Title and cover filled in. Type the artist.");
    }
  }

  function pickFile(file: File | undefined) {
    if (!file) return;
    if (!/^audio\//.test(file.type) && !/\.(mp3|m4a|aac|ogg|wav|flac|weba)$/i.test(file.name)) return setMessage("That is not a music file.");
    if (file.size > MAX_SONG_BYTES) return setMessage("That file is over 6 MB. Pick a shorter or smaller one.");
    const url = keepSongFile(file);
    onChange({ url, art: null, file: "device", ...fromFileName(file.name) });
    setText("");
    setMessage("Song added from your phone.");
  }

  const edit = (patch: Partial<PinnedSong>) => song && onChange({ ...song, ...patch });
  const link = song && !song.file ? readPinnedLink(song.url) : null;

  return (
    <>
      <label className="field">Search a song, or paste a link
        <input value={text} type="search" enterKeyHint="search" autoComplete="off" placeholder="Song name or link" aria-label="Song name or link"
          onChange={(e) => {
            const value = e.target.value;
            setText(value);
            if (!value) setMessage("");
            if (splitSongText(value, readPinnedLink).link) use(value);
          }}
          onKeyDown={(e) => { if (e.key === "Enter" && !term) use(text); }} />
      </label>
      {term.length >= 2 && matches.length > 0 && (
        <ul className="song-matches" aria-label="Songs found">
          {matches.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => choose(m)}>
                <strong>{m.title}</strong>
                <span>{m.artist}{m.album && `, ${m.album}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="hint">Apple Music and YouTube songs play right on your page. Spotify and Instagram links work too. Search results come from Apple.</p>
      <label className="paper-button pick-many">
        Or pick a song from your phone
        <input type="file" accept="audio/*" aria-label="Song file" onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <p className="form-note" role="status">{message}</p>
      {song && (
        <>
          {link && <p className="hint">{OPENS[link.source]}. You can change the names below.</p>}
          <label className="field">Song name<input value={song.title} maxLength={80} aria-label="Song name" onChange={(e) => edit({ title: e.target.value })} /></label>
          <label className="field">Artist<input value={song.artist} maxLength={80} aria-label="Artist" onChange={(e) => edit({ artist: e.target.value })} /></label>
          <button type="button" className="quiet" onClick={() => { onChange(null); setText(""); setMessage(""); }}>Take the song off</button>
        </>
      )}
      <p className="hint">A song file is public once you publish, so use one you are allowed to share.</p>
    </>
  );
}
