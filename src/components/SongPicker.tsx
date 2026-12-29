"use client";

import { useState } from "react";
import { keepSongFile } from "@/lib/data";
import { MAX_SONG_BYTES, fromFileName, lookUpSong, splitSongText } from "@/lib/songs";
import type { PinnedSong } from "@/lib/types";

/** Paste a link, or pick a music file from the phone. */
export function SongPicker({ song, onChange }: { song: PinnedSong | null; onChange: (song: PinnedSong | null) => void }) {
  const [text, setText] = useState(song && !song.file ? song.url : "");
  const [message, setMessage] = useState("");

  async function use(value: string) {
    const { link, title, artist } = splitSongText(value);
    if (!link) return setMessage(value.trim() ? "Paste a Spotify or YouTube link." : "");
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

  return (
    <>
      <label className="field">Paste a Spotify or YouTube link
        <input value={text} inputMode="url" placeholder="https://" aria-label="Song link"
          onChange={(e) => {
            const value = e.target.value;
            setText(value);
            if (splitSongText(value).link) use(value);
          }}
          onKeyDown={(e) => { if (e.key === "Enter") use(text); }} />
      </label>
      <label className="paper-button pick-many">
        Or pick a song from your phone
        <input type="file" accept="audio/*" aria-label="Song file" onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <p className="form-note" role="status">{message}</p>
      {song && (
        <>
          <label className="field">Song name<input value={song.title} maxLength={80} aria-label="Song name" onChange={(e) => edit({ title: e.target.value })} /></label>
          <label className="field">Artist<input value={song.artist} maxLength={80} aria-label="Artist" onChange={(e) => edit({ artist: e.target.value })} /></label>
          <button type="button" className="quiet" onClick={() => { onChange(null); setText(""); setMessage(""); }}>Take the song off</button>
        </>
      )}
      <p className="hint">A song file is public once you publish, so use one you are allowed to share.</p>
    </>
  );
}
