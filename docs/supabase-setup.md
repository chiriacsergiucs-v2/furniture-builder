# Setting up accounts (Supabase)

Accounts, saving pieces and templates to an account, and share links (ADR-126 to ADR-138) need a Supabase project.
The deployed app is built with the project set in section 4; the steps below make that project ready.
These steps are done once, by the owner of the backend account (G-219). Nothing here can be done from the app.

## 1. Create the project

1. Create a Supabase account under your own name and a new project in an **EU region** (G-218), on the **Free** plan
   (G-213).
2. Note the project URL (`https://<ref>.supabase.co`) and the **anon (public) key** from Project settings › API. Never
   copy the `service_role` key anywhere: the app must not have it (ADR-131, `tests/security.test.ts`).

Free plan facts used here (web search 2026-10-28 citing supabase.com/pricing; supabase.com itself was not reachable
from the build session, so check them on the page): 500 MB database, 1 GB file storage, 50,000 monthly active users,
2 active projects, **free projects pause after 1 week of inactivity** (restored from the dashboard, no data deleted);
Pro is $25 per month.

## 2. Create the tables and rules

Open SQL editor and run every file in `supabase/migrations/` once, one at a time, in this order:

1. `20261028000000_accounts.sql` — creates `records` and `shares`, the row-level security rules and the functions the
   app calls.
2. `20261109000000_assistant.sql` — the assistant's daily request count.
3. `20261127000000_records_writes_via_functions.sql` — saved items are written only through functions.
4. `20261223000000_limits.sql` — server limits from the 2026-12-23 security audit.
5. `20261224000000_audit_fixes.sql` — fixes from the 2026-12-24 audit, including `my_assistant_usage`, which the app
   calls.
6. `20261226000000_share_pictures.sql` — share links send the item's board pictures (ADR-325). The app works before it is
   run: links then open without pictures, and the app says so. After it, links already made send pictures too.
7. `20261228000000_assistant_give_back.sql` — a failed assistant call gives its request back.
8. `20261228000100_share_picture_budget.sql` — a project-wide daily budget for shared-picture requests.
9. `20261231000000_share_picture_budget_first.sql` — a spent picture budget is refused before the pictures are read.

The same rules are tested on a local PostgreSQL with `bash tools/supabase/test-sql.sh`.

## 3. Sign-in settings (Authentication)

- **URL configuration:** Site URL `https://chiriacsergiucs-v2.github.io/furniture-builder/`; add the same URL to
  the redirect URLs, and nothing else but the app's address below. Do not add `http://localhost:5173/furniture-builder/`: it is allowed only by the local
  stack (`supabase/config.toml`, G-544 L-6).
  For the Android app (ADR-322, G-747) also add `io.github.chiriacsergiucsv2.furniturebuilder://auth` and
  `io.github.chiriacsergiucsv2.furniturebuilder://auth/reset`; without them Google sign-in and password reset from the app return to the web app instead.
- **Email provider:** on. Turn **Confirm email off** (G-254: no email verification).
- **Google provider:** on, with a Google Cloud OAuth client (G-248): create an OAuth client of type _Web application_
  in Google Cloud Console, add Supabase's callback URL shown on the provider page as an authorised redirect URI,
  and paste its client id and secret into Supabase. The consent screen asks only for name and email
  (`openid email profile`).
- **Account linking:** a Google login and a password login with the same email stay separate accounts (G-249). Keep
  Supabase's automatic linking of unverified identities off.
- **Emails (G-250):** the built-in email sender is used. Note: search results (2026-10-28) say Supabase's built-in
  sender sends only to addresses of the project's own team, about 2 emails per hour. Password-reset emails will then
  not reach other users. A custom SMTP sender (Authentication › Emails › SMTP) fixes that; see G-276.

## 4. Turn accounts on in the deployed app

Nothing to do here. The project is `https://nllwhcxvcbtjfkdhsyse.supabase.co`; its URL and publishable key are
set as defaults in `.env.android` (user 2026-10-28). `ci.yml`, `deploy.yml` and the Android build read that file, so
every `Deploy GitHub Pages` run already builds with accounts: the **Account** button appears in the top bar and the content security policy allows only
that Supabase origin (ADR-131).

Only to point the app at a different project, add repository variables in GitHub (Settings › Secrets and
variables › Actions › **Variables**); when set, they take the place of the defaults in `ci.yml` and `deploy.yml`
(`android.yml` does not read them):

- `SUPABASE_URL` = the project URL
- `SUPABASE_ANON_KEY` = the anon (publishable) key
