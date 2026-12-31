import type { Photo, Profile, ProfileBundle, RollPhoto, ThemeId, WallEntry } from "./types";

/** The sample capsule always opens next New Year, so it never looks stale. */
export const nextNewYear = () => new Date(Date.UTC(new Date().getUTCFullYear() + 1, 0, 1)).toISOString();

export const sampleProfile: Profile = {
  id: "sample-kai",
  username: "kai",
  display_name: "Kai Mehra",
  avatar_url: "/sample/avatar.webp",
  status_text: "with love, from the rooftop",
  timezone: "Asia/Kolkata",
  theme: "y2k_daisy",
  photo_layout: "polaroid",
  analog_filter: true,
  photo_filter: "warm",
  stickers: ["satin_bow", "plumeria", "wax_seal"],
  pinned_song: {
    url: "https://open.spotify.com/search/paper%20boats",
    title: "Paper Boats",
    artist: "The Late Ferry",
    art: "/sample/cover.webp",
  },
  socials: {},
  links: [
    { id: "k1", title: "Instagram", url: "https://instagram.com/" },
    { id: "k2", title: "Chat on WhatsApp", url: "https://wa.me/15550100123" },
    { id: "k3", title: "My little shop", url: "https://etsy.com/" },
    { id: "k4", title: "Buy me a coffee", url: "https://buymeacoffee.com/" },
  ],
  wall_auto_approve: true,
  question: "Which song reminds you of me?",
  question_set_at: "2026-12-27T10:00:00Z",
  capsule_title: "Open on New Year",
  capsule_opens_at: nextNewYear(),
  roll_enabled: true,
  verified: false,
  verified_instagram: "",
  suspended: false,
  birthday: "",
  right_now: { reading: "the same letter, again", watching: "old cricket replays", craving: "raw mango with salt" },
  date_stamp: true,
};

/** Always a few days off, so the countdown can be seen. */
const soon = () => new Date(Date.now() + 6 * 86_400_000).toISOString().slice(5, 10);

export const samplePhotos: Photo[] = [
  { id: "p1", image_url: "/sample/sea.webp", caption: "the sea kept our secrets", position: 1, taken_on: "2026-05-17" },
  { id: "p2", image_url: "/sample/picnic.webp", caption: "sunday, mango season", position: 2, taken_on: "2026-06-07" },
  { id: "p3", image_url: "/sample/street.webp", caption: "last bus home", position: 3, taken_on: "2026-11-21" },
];

const entry = (id: string, e: Partial<WallEntry>): WallEntry => ({
  id,
  profile_id: "sample-kai",
  author_name: "anon",
  entry_type: "note",
  paper_style: "scrap",
  content: "",
  song_url: null,
  doodle_data: null,
  is_approved: true,
  is_pinned: false,
  created_at: "2026-12-20T15:44:00Z",
  opens_at: null,
  answer_to: null,
  report_count: 0,
  reviewed: false,
  owner_heart: false,
  owner_reply: "",
  ...e,
});

export const sampleEntries: WallEntry[] = [
  entry("a1", { author_name: "isha", content: "the one from the night bus. you know which.", answer_to: "Which song reminds you of me?", created_at: "2026-12-27T18:00:00Z" }),
  entry("e1", { author_name: "mira", content: "you still owe me a mixtape. side B only, please.", is_pinned: true, owner_heart: true, owner_reply: "friday. bring the tape." }),
  entry("e2", { author_name: "dev", paper_style: "postcard", content: "greetings from the hills! the chai here is unreal. wish you were on this bench.", created_at: "2026-12-18T09:00:00Z" }),
  entry("e3", { author_name: "noor", entry_type: "song", content: "Window Seat - Juniper Lane", created_at: "2026-12-16T12:00:00Z" }),
  entry("e4", {
    author_name: "tara", entry_type: "doodle", created_at: "2026-12-14T12:00:00Z",
    doodle_data: {
      v: 1,
      s: [
        { c: 2, p: [150, 70, 132, 48, 106, 52, 96, 76, 104, 102, 126, 126, 150, 148, 176, 126, 198, 102, 206, 76, 194, 52, 168, 48, 150, 70] },
        { c: 3, p: [40, 172, 62, 160, 82, 172, 104, 160, 126, 172] },
        { c: 1, p: [226, 150, 238, 120, 232, 100] },
        { c: 0, p: [232, 98, 220, 90, 228, 82, 238, 90, 246, 82, 254, 92, 240, 100, 232, 98] },
      ],
    },
  }),
  entry("s1", {
    author_name: "riya", entry_type: "slam", created_at: "2026-12-13T12:00:00Z",
    slam: { nick: "Professor", first: "the library fine queue", memory: "singing in the rain at the bus stop", song: "Paper Boats", wish: "that you finally sleep on time" },
  }),
  entry("e6", { author_name: "back bench", paper_style: "chit", content: "canteen after 3rd period? pass it on", created_at: "2026-12-11T12:00:00Z" }),
  entry("e5", { author_name: "anon", paper_style: "ticket", content: "admit one: to the next rooftop night", created_at: "2026-12-12T12:00:00Z" }),
];

const rolled = (id: string, author_name: string, file: string, caption: string, created_at: string): RollPhoto => ({
  id, profile_id: "sample-kai", author_name, caption, path: "", image_url: file,
  is_approved: true, shows_at: created_at, created_at, report_count: 0, reviewed: true,
});

export const sampleRoll: RollPhoto[] = [
  rolled("r1", "mira", "/sample/lanterns.webp", "rooftop, 1 a.m.", "2026-12-24T12:00:00Z"),
  rolled("r2", "dev", "/sample/cake.webp", "you blew out nothing", "2026-12-21T12:00:00Z"),
];

export const sampleBundle = (theme?: ThemeId): ProfileBundle => ({
  profile: {
    ...sampleProfile,
    // Left off the clean look, so its sample opens as quiet as a new page.
    birthday: (theme ?? sampleProfile.theme) === "y2k_daisy" ? "" : soon(),
    capsule_opens_at: nextNewYear(),
    theme: theme ?? sampleProfile.theme,
    photo_layout: sampleProfile.photo_layout,
  },
  photos: samplePhotos,
  entries: sampleEntries,
  roll: sampleRoll,
  sealed: 3,
  developing: 1,
  quiz: {
    questions: [
      { q: "What do I order at the canteen?", options: ["Samosa and chai", "Cold coffee", "Nothing, I steal yours"] },
      { q: "Where do I go to think?", options: ["The library", "The rooftop", "The last bus seat"] },
      { q: "What would I never lend you?", options: ["My headphones", "My blue pen", "My lunch"] },
    ],
    answers: [2, 1, 1],
  },
  scores: [{ player: "mira", score: 3, total: 3 }, { player: "dev", score: 2, total: 3 }],
  counts: { visits: 412, planes: 37 },
});
