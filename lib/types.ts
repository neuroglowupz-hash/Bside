export type BsideTheme = "obsidian" | "darkroom" | "archive";

export interface PinnedSong {
  title: string;
  artist: string;
  url: string;
  cover_url?: string;
}

export interface SocialLinks {
  instagram?: string;
  spotify?: string;
  x?: string;
  youtube?: string;
  letterboxd?: string;
  custom?: string;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  status_text: string;
  timezone: string;
  theme: BsideTheme;
  monochrome_mode: boolean;
  pinned_song: PinnedSong | null;
  socials: SocialLinks;
  wall_auto_approve: boolean;
  created_at: string;
}

export interface ScrapbookPhoto {
  id: string;
  profile_id: string;
  image_url: string;
  caption: string;
  position: number;
}

export type WallEntryType = "note" | "song" | "doodle";

export interface WallEntry {
  id: string;
  profile_id: string;
  author_name: string;
  entry_type: WallEntryType;
  content: string;
  song_url?: string | null;
  doodle_svg?: string | null;
  is_approved: boolean;
  is_pinned: boolean;
  created_at: string;
}

export interface FullProfile {
  profile: Profile;
  photos: ScrapbookPhoto[];
  entries: WallEntry[];
}
