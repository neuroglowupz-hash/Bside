# bside (`bside.in`)

A tactile, quiet-luxury **Digital Scrapbook + Interactive Bio** for everyday people — inspired by darkroom photography, vinyl B-sides, and Swiss editorial minimalism.

## Highlights
- **3 Locked Curated Themes:** `Obsidian` (`#070707`), `Darkroom` (`#0C0A09` + film amber `#D6B28D`), and `Archive` (`#F4F2ED` archival paper light mode).
- **Typography:** `Instrument Serif` (display names & editorial headlines), `Geist` (UI/body), and `Geist Mono` (handles, timestamps, micro-labels).
- **Zero Paid APIs ($0 Forever):**
  - Client-side Canvas image compression (`lib/image-compress.ts`: max `900px`, WebP `0.78`, target `<100KB`).
  - Free Spotify & YouTube **oEmbed** metadata route (`/api/oembed`) to fetch real track title, artist, and album cover thumbnail without API keys.
  - Inline monochrome finger-doodle drawing pad (`240×90px`, `touch-action: none`) stored as compact SVG path strings (`<3KB` text in Postgres).
- **Tactile Polaroid Stack:** Drag/flick cycling with Framer Motion physics, tap-to-bring-front, full-screen darkroom lightbox, and optional monochrome film filter.
- **B-Side Track Player:** Horizontal cassette/vinyl card with peeking spinning vinyl disc, animated equalizer bars, and inline Spotify/YouTube embed preview.
- **The Wall:** Zero-login guestbook with 3 visitor modes (**Note**, **Song**, **Doodle**), 60s `localStorage` cooldown, profanity filter, pinning, and approval toggle.
- **9:16 Instagram Story Card Studio:** Client-side `1080×1920` Canvas PNG generator with 2 templates (**Scrapbook Card** and **Wall Receipt** rendering real SVG doodles).

## Routes
- `/` — Minimal hero (*"Your personal B-side."*), live username claim bar, and embedded `@kai` artifact demo
- `/[username]` — Public profile with living timezone clock, Polaroid deck, spinning vinyl track card, links row, The Wall, viral footer, dynamic OpenGraph/Twitter tags, and custom unclaimed 404 screen
- `/edit` — Studio editor (`Edit | Preview` pill toggle on mobile, split-screen on desktop) with theme switcher, timezone picker, oEmbed track fetch, compressed uploads, wall moderation, and Story Card Studio
- `/api/oembed` — Free server-side Spotify/YouTube oEmbed metadata proxy
- `/auth/callback` — Supabase OAuth & Email Magic Link callback

## Setup
```bash
npm install
npm run dev
```

Runs automatically in **Local Studio Mode** (`localStorage` seeded with `@kai`) when Supabase environment variables aren't configured.

### Connecting Supabase (Free Tier)
1. Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor (`profiles`, `scrapbook_photos`, `wall_entries`, RLS policies, approval trigger, and `bside-media` bucket).
2. Enable **Google OAuth** and/or **Email Magic Link** under Authentication → Providers and add `https://your-domain/auth/callback` to Redirect URLs.
3. Copy `.env.local.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_SITE_URL`.
4. Deploy free on Vercel Hobby Tier.
