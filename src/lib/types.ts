export type ThemeId = "open_journal" | "summer_clothesline" | "y2k_daisy" | "tokyo_zine";
export type PhotoLayout = "polaroid" | "film_strip" | "grid";
export type PhotoFilter = "warm" | "bw" | "faded" | "none";

export const MAX_PHOTOS = 9;

export const PHOTO_LAYOUTS: { id: PhotoLayout; name: string }[] = [
  { id: "polaroid", name: "Polaroid" },
  { id: "film_strip", name: "Film strip" },
  { id: "grid", name: "Grid" },
];
export const PHOTO_FILTERS: { id: PhotoFilter; name: string }[] = [
  { id: "warm", name: "Warm film" },
  { id: "bw", name: "Black & white" },
  { id: "faded", name: "Faded" },
  { id: "none", name: "No filter" },
];
export type StickerId = "satin_bow" | "plumeria" | "postage_stamp" | "paper_stars" | "wax_seal" | "gold_star";
export type SocialKey = "instagram" | "spotify" | "x" | "youtube" | "letterboxd" | "custom";
export type EntryType = "note" | "song" | "doodle" | "slam";
export type PaperStyle = "scrap" | "ticket" | "postcard" | "chit";

/** The slam book's blanks, like the ones passed round at school. */
export const SLAM_FIELDS = [
  { key: "nick", ask: "What do you call me?" },
  { key: "first", ask: "Where did we first meet?" },
  { key: "memory", ask: "Your favourite memory of us" },
  { key: "song", ask: "A song that is so me" },
  { key: "wish", ask: "Your wish for me" },
] as const;
export type Slam = Partial<Record<(typeof SLAM_FIELDS)[number]["key"], string>>;

export const NOW_FIELDS = [
  { key: "reading", name: "Reading" },
  { key: "watching", name: "Watching" },
  { key: "missing", name: "Missing" },
  { key: "craving", name: "Craving" },
] as const;
export type RightNow = Partial<Record<(typeof NOW_FIELDS)[number]["key"], string>>;

export interface Quiz {
  questions: { q: string; options: string[] }[];
  /** Which option is right, for the owner only. Empty when a visitor reads the page. */
  answers: number[];
}

export interface QuizScore {
  player: string;
  score: number;
  total: number;
  /** Which questions they got right, and what they tapped. Only on the player's own device. */
  marks?: boolean[];
  picks?: number[];
}

export interface Counts {
  visits: number;
  planes: number;
}

export interface PinnedSong {
  url: string;
  title: string;
  artist: string;
  art: string | null;
  /** Set when it is an audio file, not a link: "device" before publishing, "upload" after. */
  file?: "device" | "upload";
}

export type Socials = Partial<Record<SocialKey, string>>;

/** One big button. Its kind and icon are read from the address. */
export interface LinkItem {
  id: string;
  title: string;
  url: string;
}

/** Field names match the database columns in supabase/schema.sql. */
export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  status_text: string;
  timezone: string;
  theme: ThemeId;
  photo_layout: PhotoLayout;
  analog_filter: boolean;
  photo_filter: PhotoFilter;
  stickers: StickerId[];
  pinned_song: PinnedSong | null;
  socials: Socials;
  /** In the order shown. Empty on pages that still use the old fixed links. */
  links: LinkItem[];
  wall_auto_approve: boolean;
  /** Question of the week. Empty means none is pinned. */
  question: string;
  question_set_at: string | null;
  /** Time capsule: sealed notes stay shut until this moment. */
  capsule_title: string;
  capsule_opens_at: string | null;
  /** Friends may add photos, which show the next day once approved. */
  roll_enabled: boolean;
  /** Set by the admin only. */
  verified: boolean;
  verified_instagram: string;
  suspended: boolean;
  /** "MM-DD", or empty. The year is never asked for. */
  birthday: string;
  right_now: RightNow;
  /** Orange film-camera date on photos. */
  date_stamp: boolean;
}

export interface BadgeRequest {
  instagram: string;
  status: "pending" | "approved" | "rejected";
}

export interface Photo {
  id: string;
  image_url: string;
  caption: string;
  /** 1 to MAX_PHOTOS. */
  position: number;
  /** "YYYY-MM-DD" from the picture file, for the date stamp. */
  taken_on?: string | null;
}

/** A drawing kept as short lists of points on a 300 x 200 pad. */
export interface Doodle {
  v: 1;
  s: { c: number; p: number[] }[];
}

export interface WallEntry {
  id: string;
  profile_id: string;
  author_name: string;
  entry_type: EntryType;
  paper_style: PaperStyle;
  content: string;
  song_url: string | null;
  doodle_data: Doodle | null;
  is_approved: boolean;
  is_pinned: boolean;
  created_at: string;
  /** Set when the note is sealed in the time capsule. */
  opens_at: string | null;
  /** The question this note answers, if any. */
  answer_to: string | null;
  report_count: number;
  /** The owner has looked at it, so more reports no longer hide it. */
  reviewed: boolean;
  slam?: Slam | null;
  owner_heart?: boolean;
  owner_reply?: string;
}

export interface RollPhoto {
  id: string;
  profile_id: string;
  author_name: string;
  caption: string;
  /** Place in the private "roll" storage bucket. */
  path: string;
  /** A short-lived address to show it, filled in when read. */
  image_url: string;
  is_approved: boolean;
  shows_at: string;
  created_at: string;
  report_count: number;
  reviewed: boolean;
}

export type NewWallEntry = Pick<
  WallEntry,
  "author_name" | "entry_type" | "paper_style" | "content" | "song_url" | "doodle_data" | "opens_at" | "answer_to" | "slam"
>;

export interface ProfileBundle {
  profile: Profile;
  photos: Photo[];
  entries: WallEntry[];
  roll: RollPhoto[];
  /** Approved notes still shut in the capsule (their words are not sent). */
  sealed: number;
  /** Approved friend photos that show from tomorrow. */
  developing: number;
  quiz?: Quiz | null;
  scores?: QuizScore[];
  counts?: Counts;
  /** Taps on each link, read only by the page's owner. */
  taps?: Record<string, number>;
}

export const THEMES: { id: ThemeId; name: string; swatch: string }[] = [
  { id: "y2k_daisy", name: "Clean Y2K", swatch: "linear-gradient(135deg,#eaf6ff 0%,#a9d4ff 50%,#1b63c4 50%)" },
  { id: "open_journal", name: "Open Journal", swatch: "linear-gradient(135deg,#f6f1e3 55%,#6b7a3a 55%)" },
  { id: "summer_clothesline", name: "Summer Clothesline", swatch: "linear-gradient(180deg,#8cc4ec 55%,#7fa94a 55%)" },
  { id: "tokyo_zine", name: "2007 Tokyo Zine", swatch: "linear-gradient(160deg,#f6efdd 50%,#d9632b 50%)" },
];

export const STICKERS: { id: StickerId; name: string }[] = [
  { id: "satin_bow", name: "Satin bow" },
  { id: "plumeria", name: "Plumeria" },
  { id: "postage_stamp", name: "Postage stamp" },
  { id: "paper_stars", name: "Paper stars" },
  { id: "wax_seal", name: "Wax seal" },
  { id: "gold_star", name: "Gold star" },
];

/** Notes a wall needs before the gold star can be used. */
export const GOLD_STAR_NOTES = 5;
