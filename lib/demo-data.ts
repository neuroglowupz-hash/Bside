import type { FullProfile } from "./types";

export const DEMO_PROFILE_ID = "00000000-0000-4000-8000-000000000001";

// Compact minimalist hand-drawn signature heart + underline SVG path (< 300 bytes)
const SAMPLE_DOODLE_HEART =
  "M 112 46 C 110 34, 96 32, 95 44 C 94 56, 112 66, 112 66 C 112 66, 130 56, 129 44 C 128 32, 114 34, 112 46 M 78 72 Q 112 68 148 73";

const SAMPLE_DOODLE_STAR =
  "M 120 18 L 126 38 L 146 39 L 130 51 L 136 70 L 120 58 L 104 70 L 110 51 L 94 39 L 114 38 Z M 68 46 Q 74 44 80 46 M 160 46 Q 166 44 172 46";

export const INITIAL_DEMO_DATA: Record<string, FullProfile> = {
  kai: {
    profile: {
      id: DEMO_PROFILE_ID,
      username: "kai",
      display_name: "Kai Mercer",
      avatar_url: "/demo/kai-avatar.jpg",
      status_text: "listening to the rain",
      timezone: "Asia/Kolkata",
      theme: "obsidian",
      monochrome_mode: true,
      pinned_song: {
        title: "Space Song",
        artist: "Beach House",
        url: "https://open.spotify.com/track/7H0ya83CMmgFcOhw0UB6ow",
        cover_url: "/demo/kai-album.jpg",
      },
      socials: {
        instagram: "https://instagram.com/kai.bside",
        spotify: "https://open.spotify.com",
        x: "https://x.com/kaimercer",
        youtube: "https://youtube.com",
        letterboxd: "https://letterboxd.com",
        custom: "https://bside.in/kai",
      },
      wall_auto_approve: true,
      created_at: "2026-11-12T18:30:00.000Z",
    },
    photos: [
      {
        id: "demo-photo-1",
        profile_id: DEMO_PROFILE_ID,
        image_url: "/demo/kai-1.jpg",
        caption: "DEC 26 · late rain",
        position: 1,
      },
      {
        id: "demo-photo-2",
        profile_id: DEMO_PROFILE_ID,
        image_url: "/demo/kai-2.jpg",
        caption: "DEC 21 · 2am walk, hp5",
        position: 2,
      },
      {
        id: "demo-photo-3",
        profile_id: DEMO_PROFILE_ID,
        image_url: "/demo/kai-3.jpg",
        caption: "DEC 14 · contact sheet",
        position: 3,
      },
    ],
    entries: [
      {
        id: "demo-entry-1",
        profile_id: DEMO_PROFILE_ID,
        author_name: "maya",
        entry_type: "song",
        content: "Nights - Frank Ocean",
        song_url: "https://open.spotify.com/track/7eqoqGkKwgOaWNNHx90uEZ",
        doodle_svg: null,
        is_approved: true,
        is_pinned: true,
        created_at: "2026-12-27T08:15:00.000Z",
      },
      {
        id: "demo-entry-2",
        profile_id: DEMO_PROFILE_ID,
        author_name: "mira",
        entry_type: "doodle",
        content: "",
        song_url: null,
        doodle_svg: SAMPLE_DOODLE_HEART,
        is_approved: true,
        is_pinned: false,
        created_at: "2026-12-27T06:40:00.000Z",
      },
      {
        id: "demo-entry-3",
        profile_id: DEMO_PROFILE_ID,
        author_name: "sam",
        entry_type: "note",
        content: "your desk lamp + turntable corner feels like a quiet film still.",
        song_url: null,
        doodle_svg: null,
        is_approved: true,
        is_pinned: false,
        created_at: "2026-12-27T04:12:00.000Z",
      },
      {
        id: "demo-entry-4",
        profile_id: DEMO_PROFILE_ID,
        author_name: "arjun",
        entry_type: "song",
        content: "Apocalypse - Cigarettes After Sex",
        song_url: "https://open.spotify.com/track/0yc6Gst2xkRu0eMLeRMnGH",
        doodle_svg: null,
        is_approved: true,
        is_pinned: false,
        created_at: "2026-12-26T16:04:00.000Z",
      },
      {
        id: "demo-entry-5",
        profile_id: DEMO_PROFILE_ID,
        author_name: "ren",
        entry_type: "doodle",
        content: "",
        song_url: null,
        doodle_svg: SAMPLE_DOODLE_STAR,
        is_approved: true,
        is_pinned: false,
        created_at: "2026-12-26T11:22:00.000Z",
      },
      {
        id: "demo-entry-6",
        profile_id: DEMO_PROFILE_ID,
        author_name: "noa",
        entry_type: "note",
        content: "bookmarked this page for whenever i need silence.",
        song_url: null,
        doodle_svg: null,
        is_approved: true,
        is_pinned: false,
        created_at: "2026-12-25T11:22:00.000Z",
      },
    ],
  },
};
