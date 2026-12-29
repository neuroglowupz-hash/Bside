# bside

A scrapbook bio page: photos, one pinned song, link stamps and a wall that friends can sign, plus a
question of the week, a time capsule, story cards for any note and a friends' photo roll.
Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion and Supabase. Free tiers only.

**Not yet built with Next.js.** It was written where packages could not be downloaded, so run
`npm install` and `npm run build` first and fix anything they report.

## Run it

You need Node 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no keys it runs in **demo mode**: the sample page is at `/kai`
(add `?theme=summer_clothesline`, `y2k_daisy` or `tokyo_zine`), and what you make in `/edit`
is saved in your browser only.

## Claim first, lock later

Anyone can build a whole page and publish it with no login. It is kept in their browser
(IndexedDB) while they build. On **Publish** the live site makes a Supabase anonymous account.
**Lock this page to you** adds Google or an email code to that same account, so the page and its
notes stay. `/admin` handles reports, suspensions, reserved names and verified badges.
See "How ownership works" in [GO-LIVE.md](GO-LIVE.md).

## What a page can do

Photos (with an old camera date), pinned song, link stamps, "right now" card, birthday countdown,
guestbook (notes, class chits, songs, doodles, slam book pages, owner replies and hearts, filters),
question of the week, time capsule, friendship quiz with a score card, friends' photo roll, paper
planes, visitor counter, story cards and a wall poster, WhatsApp invites, data download and page
deletion. Run `supabase/schema.sql` again after updating; it is safe to repeat.

## Songs

- A Spotify or YouTube link fills the card at once and opens in a new tab. The live site also
  fetches the real title and cover (free oEmbed) and adds a **Play it here** button.
- Or pick an audio file from your phone (6 MB at most). It is public once published, so use only
  music you are allowed to share.

## Go live

Follow [GO-LIVE.md](GO-LIVE.md): Supabase, Vercel and Google sign-in, all doable from a phone.
To run live on your computer instead, copy `.env.example` to `.env.local`, fill in the two Supabase
values and restart `npm run dev`.

## How friends' posts are protected

All of this is enforced by the database (`supabase/schema.sql`), not just the page.

- Visitors can only add. A new page holds every note until the owner approves it
  (the owner can switch that off for notes).
- Friend photos always need approval and never show before the next day. Their files sit in a
  private bucket, so an unapproved file cannot be opened by anyone else.
- Anyone can report a note or photo. Three reports take it down until the owner looks; once the
  owner approves it again, reports no longer hide it.
- Sealed capsule notes cannot be read by visitors before the date. The owner can peek, to check them.
- A wall takes at most 10 notes a minute, a roll holds at most 30 unapproved photos and takes
  30 uploads a day.
- The browser adds a 60 second wait and a basic bad-word filter. A script could skip those.
- Links are only shown if they start with http or https.

## Known limits

- Spotify's free song lookup gives the title and cover, not the artist. Type the artist.
- iPhones can't write WebP, so photos from them are saved as small JPEGs.
- The wall shows the newest 60 notes and the roll the newest 24 photos.
- Reports are not tied to a person, so one visitor could report something three times.

## Where things are

```
src/app          pages: front, /[username], /edit, /admin, /api/oembed
src/components   the scrapbook pieces (photos, song card, wall, studio, story card)
src/lib          data, image shrinking, drawings, story card painting, all sticker art
src/styles       paper, themes and layout
supabase         schema.sql (the one file to paste into Supabase)
public/sample    the painted sample photos
```
