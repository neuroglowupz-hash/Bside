# Put bside online (you can do this from a phone)

You type every key yourself, into Supabase and Vercel. Never send keys or passwords in a chat.
Menu names on these sites change now and then; look for the closest one.

## 1. Code on GitHub
The code is on the `main` branch of `neuroglowupz-hash/Bside`. The app that was there before is saved
on the `main-backup` branch. The repository is public: anyone can read this code.

## 2. Database (supabase.com)
1. Make a new free project, not one an older app uses. Keep the database password to yourself.
2. Open **SQL Editor > New query**. Open `supabase/schema.sql` on GitHub, copy all of it, paste, **Run**.
3. Open **Project Settings > API**. Keep this tab: you need the **Project URL** and the
   **anon** (or **publishable**) key. Never use the `service_role` or secret key.

## 3. Website (vercel.com)
1. Sign in with GitHub. **Add New > Project** and pick the repository. Make a new project, so sites
   already built from this repository keep their own settings.
2. Under **Environment Variables** add these, then press **Deploy**.

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | the Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the anon or publishable key |
   | `NEXT_PUBLIC_SITE_URL` | your site address, e.g. `https://bside-yourname.vercel.app` |

3. `vercel.json` on `main` switches automatic deploys off. When your new site is set up, delete that
   file on GitHub (open it, press the bin icon, commit). That commit starts a real build on **every**
   Vercel site linked to this repository, so older sites switch to this app too. To keep an older site
   as it is, first disconnect it under its **Settings > Git**.
4. This code has not had a real build yet. If it fails, send me the error lines from the build log.

## 4. Sign-in switches (Supabase)
Open **Authentication > Sign In / Providers**:
- switch on **Allow anonymous sign-ins** (Publish does not work without it);
- switch on **Allow manual linking** (needed to add Google to a page);
- under **Email**, switch **Confirm email** off, so people can sign up with an email and password at
  once. Supabase's own mailer only writes to your project team, so with it on, nobody else can
  sign up until you add your own mail sender (step 6). With it off, an email is not proven to be
  the person's own;
- leave CAPTCHA protection off (the site does not send one yet).

## 5. Site address (Supabase)
**Authentication > URL Configuration**
- **Site URL:** your site address.
- **Redirect URLs:** add your site address followed by `/**`.

## 6. Email codes ("Forgot it?")
This needs your own mail sender under **Authentication > Emails > SMTP Settings**. Then open the
**Email Templates** and add this line to "Magic Link", "Change Email Address" and "Confirm signup":

    Or type this code: {{ .Token }}

## 7. Google sign-in
1. In Supabase open **Authentication > Sign In / Providers > Google** and copy the **Callback URL**.
2. At console.cloud.google.com make a project, then set up the **OAuth consent screen**
   (External, app name, your email) and publish it.
3. **Credentials > Create credentials > OAuth client ID > Web application**. Under
   **Authorised redirect URIs** paste the Callback URL.
4. Copy the client ID and secret into the Supabase Google screen yourself, switch it on, save.

## 8. Make yourself the admin
1. On your live site, publish your own page and lock it with Google.
2. In Supabase open **SQL Editor** and run this, with your username in place of `yourname`:

       insert into public.admins (user_id)
       select id from public.profiles where username = 'yourname';

3. Open `your-site-address/admin`. Only that account can use it; the database checks every action.

Reserve famous names there before you share the site.

## 9. Your own domain
The domain is `mybside.in`. It is added in Vercel under **Settings > Domains** (with `www`).
At the shop where it was bought, add an **A** record (`@`) and a **CNAME** record (`www`) with the
values Vercel shows. When it opens, set Supabase's **Site URL** to `https://mybside.in` and allow
`https://mybside.in/**` and `https://www.mybside.in/**` under redirect URLs.

## How ownership works
- Claiming and publishing need no login. Until the page is locked it can be edited only from that
  browser; clearing its data or changing phone loses it.
- Locking adds Google or an email to the same account, so the page and notes stay.
- One name per account. That is not one per person: someone can make another account, within the limits.
- An unlocked page's name is freed after 30 days with no visit from its owner and no new notes or
  photos. The page is renamed, not deleted. Locked pages are never touched.
- The verified badge is yours to give: open the Instagram profile and see the bside link in the bio.
  It drops if the page changes its name.
- Suspending hides a page and stops new posts. Its uploaded files can still be opened by anyone who
  has their direct address until you delete them under **Storage**.

## Before you tell people
- Vercel's free plan is for non-commercial use.
- Build a page, press Publish, and check the photos and song came across.
- Lock it with Google, and a second one with an email code from inside Instagram. Check the page stayed.
- On a phone, try a Spotify link, a YouTube link and a song file, and "Play it here".
- From a second phone: take the quiz, fill a slam book page, send a paper plane, and check the totals.
- From your own page: reply to a note, then try "Download my page data".
- With two accounts: sign a wall, add a friend photo, approve both, report one, and check /admin.

Limits already in place: 60 new pages an hour across the site, a few files per page, and Supabase's
own limit per internet address (**Authentication > Rate Limits**).
