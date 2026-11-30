# Plan: Request access

Status (2026-11-30): **in progress**. Phases 0 to 5 done (production checked by the owner); phase 6 (removed users) waits for approval.
Source: owner request, 2026-11-29. Choices made by the owner: notify by email, approve on a page,
an approved person becomes an original user. The Google consent screen is already in production
(owner's screenshot, 2026-11-30), so outside accounts reach Jot's own check.

## Context

A Google account that is not on `ALLOWED_EMAILS` and has no join link is turned away with "That
Google account is not allowed to use Jot." It is a dead end: the person cannot ask for access.

The owner wants:

- a **Request access** button for that person,
- an **email** to the owner,
- an **Approve page** that lets them in with no secret edit and no redeploy.

An approved person is an **original user**: exactly like an email on `ALLOWED_EMAILS`, including
a join link for 3 more people. Everything stays free (Cloudflare only).

How it works today:

- **Who may sign up:** the `databaseHooks.user.create.before` hook in `worker/src/auth/auth.ts`
  refuses the sign-up unless the email passes `isEmailAllowed(email, env.ALLOWED_EMAILS)`
  (`worker/src/auth/allowlist.ts`) or a join cookie passes `canJoin` (`worker/src/auth/invites.ts`).
- **A refused person** gets no account and no session. The hook is the only place that sees their
  verified Google email.
- **The original-user check** (`isEmailAllowed`) has four callers:
  - `auth.ts`, both hooks;
  - `joinStatus`: a link dies when its maker stops being an original user;
  - `isActiveUser`, re-checked on every connection (`gate.ts`);
  - `join.ts`: only original users get a join link.
- **Google:** the consent screen is **In production**, so any Google account gets past Google and
  reaches the hook above.

## Design

1. **A refused sign-in leaves a signed proof.**
   - When the `before` hook refuses someone, it sets the `jot-refused` cookie.
   - The cookie holds their verified email and name, signed with `BETTER_AUTH_SECRET` (HMAC). It
     lasts about 15 minutes and is `HttpOnly`, `SameSite=Lax`.
   - Because nobody types an email, nobody can request access in someone else's name. There is no
     spam form and no CAPTCHA.
   - Fallback if the hook context cannot set cookies: write a pending row and put only its random
     id in the cookie.
2. **Login screen** (`app/src/auth/login-screen.tsx`).
   - With the refused-account error, a new action row "Request access · as name@gmail.com"
     appears under the error in Sign in. Arrow keys reach it like the other rows.
   - The email to show comes from `GET /api/access-requests/me`, which reads the cookie (the page
     cannot read an `HttpOnly` cookie).
   - Pressing the row sends `POST /api/access-requests`. The row then becomes the text
     "Requested. You can sign in once it's approved."
3. **Worker** (new `worker/src/access.ts`, wired in `worker/src/index.ts`).
   - Verifies the cookie.
   - Upserts into the new table `access_requests(id, email UNIQUE, name, requested_at, status:
     pending | approved)`.
   - Ignores a repeat within 24 hours, and an email that is already approved.
   - Sends one email per new request.
4. **Email to the owner.**
   - Cloudflare Email Routing `send_email` binding in `wrangler.jsonc`, sending to `OWNER_EMAIL`, the owner's
     verified address. It is free and can only send to verified addresses, so only the owner is
     ever emailed.
   - A plain-text message: name, email, and the link `https://jot.deathstalker.dev/access/<id>`.
   - Locally, `wrangler dev` only logs it.
5. **Approve page** (`/access/<id>`, an app route; keep it out of `navigateFallbackDenylist`).
   - Shows the request and an **Approve** button, which sends
     `POST /api/access-requests/<id>/approve`.
   - The Worker requires a session whose email is `OWNER_EMAIL` (new secret). Anyone else gets "Only
     the owner can approve requests."
   - Approving is a POST, so mail scanners that open links cannot approve anyone.
6. **Approved means original user.**
   - New async `isOriginalUser(env, email)`: `isEmailAllowed(...)` or an approved `access_requests`
     row.
   - It replaces `isEmailAllowed` at all four call sites, so approved people are treated exactly
     like `ALLOWED_EMAILS`.
   - Revoking: delete the row in the D1 console. The per-connection check makes it take effect.

## Phase 0: prerequisite (owner, Google Cloud Console)

- [x] **0.1** Google consent screen in production (already done; Audience shows "In production").
- [x] **0.2** Email Routing enabled on `deathstalker.dev`; the owner's destination address is
      verified (2026-11-30).

## Phase 1: data and original-user check

- [x] **1.1** `worker/migrations/0004_access_requests.sql`: the table, unique on email.
- [x] **1.2** `isOriginalUser(env, email)` in `worker/src/auth/allowlist.ts`. Replace
      `isEmailAllowed` in `auth.ts`, `invites.ts` (`joinStatus`, `isActiveUser`) and `join.ts`.
- [x] **1.3** `send_email` binding in `wrangler.jsonc` with no destination named (Cloudflare
      only delivers to verified addresses), then `pnpm cf-typegen`. `OWNER_EMAIL` is a secret, like
      `ALLOWED_EMAILS` (`.dev.vars`, `wrangler secret put`), typed in `worker/src/secrets.d.ts`:
      the owner's address stays out of git.

Done as (2026-11-30): `0004_access_requests.sql` (email stored lowercased, `approved_at`
added), applied locally with `pnpm db:migrate`. `isOriginalUser(env, email)` sits next to
`isEmailAllowed` in `allowlist.ts` and replaces it at all four call sites; comments that said
"ALLOWED_EMAILS" now say "original user". `send_email` binding `EMAIL`; `OWNER_EMAIL` added to
`secrets.d.ts` and `.dev.vars.example`. Owner: add `OWNER_EMAIL` to `.dev.vars`, and before
deploying run `pnpm db:migrate:remote` and `pnpm exec wrangler secret put OWNER_EMAIL`.

## Phase 2: request

- [x] **2.1** The `before` hook sets the signed `jot-refused` cookie when it refuses.
- [x] **2.2** `worker/src/access.ts`: `GET /api/access-requests/me` and `POST /api/access-requests`
      (cookie check, upsert, 24-hour repeat guard, email). Types in `shared/api.ts`.
- [x] **2.3** Login screen: the Request access row, then its "Requested" state. Phone layout too.

Done as (2026-11-30):

- **Refusal cookie.** `createAuth` takes an `onRefused` callback that the `before` hook calls
  when it refuses; `index.ts` passes one for `/api/auth/*` and adds the cookie to Better Auth's
  response (`withRefusedCookie`). That avoids depending on Better Auth keeping cookies set inside
  a refused hook. The cookie is `HttpOnly`, `Path=/api/access-requests`, 15 minutes, HMAC with a
  key derived from `BETTER_AUTH_SECRET` and the label `jot-refused`.
- **Routes** in `worker/src/access.ts`: `GET /me` (404 without a valid cookie) and `POST` (origin
  check, already-original answers `approved`, a pending request under 24 hours old answers
  `pending` without a second email, otherwise upsert and email). The email is raw MIME through
  `EmailMessage` from `jot@deathstalker.dev`; the name and email only go in the body. A missing
  `OWNER_EMAIL` or a send failure is logged; the request is saved either way.
- **Login screen:** `RequestAccess` in `login-screen.tsx`, under the Google row, only when there
  is an `?error=` and the cookie is valid: an action row "Request access · as <email>", then
  "Requested · you can sign in once it's approved" (or "Approved · continue with Google again").
  Google stays focused on arrival.

Checked on `pnpm dev` with a locally signed test cookie:

- `/me` is 404 with no, forged or expired cookie, and 200 with a valid one.
- A POST without Origin is 403.
- Two POSTs give one row and one email, and `/me` then says pending.
- The email's headers and body are right (written to `.wrangler/tmp/email/`).
- On the page, Down then Enter turns the row into Requested; checked at desktop and phone sizes.

Not yet checked: a real refused Google sign-in setting the cookie (owner, in 4.2).

## Phase 3: approve

- [x] **3.1** `POST /api/access-requests/<id>/approve`, owner session only.
- [x] **3.2** Approve page at `/access/<id>` (`app/src/auth/`, route in `app/src/app.tsx`): the
      request, Approve, done or not-owner states.

Done as (2026-11-30):

- **Routes** (`worker/src/access.ts`): `GET /api/access-requests/<id>` and
  `POST /api/access-requests/<id>/approve`. Both need a signed-in session whose email is
  `OWNER_EMAIL` (401 signed out, 403 anyone else, 404 unknown id). Approving flips a pending row
  to approved and returns the request.
- **Page:** `auth/approve-access-page.tsx` at `/access/<id>`, routed in `app.tsx` after sign-in.
  It shows the name and email with Not now / Approve, then "Approved. They can sign in with
  Google now." Errors show as messages. Signed out, the login screen sends Google back to the
  same `/access/<id>` (`callbackURL`).

Checked on `pnpm dev` with test sessions written to the local database:

- **Routes:** 401 / 403 / 404 / 405 / bad origin as above; the owner can read and approve.
- **Approval:** an approved email's account gets a join link from `/api/join` (403 before
  approval).
- **Page:** shows the request, Approve turns it approved, and a non-owner sees "Only the owner
  can approve access requests."

The test rows were removed afterwards.

## Phase 4: check

- [x] **4.1** `pnpm db:migrate`, `pnpm check`.
- [x] **4.2** `pnpm preview:worker` (`http://localhost:8787`), with a Google account not on
      `ALLOWED_EMAILS`:
  - it is refused, and Request access shows its email;
  - pressing it adds a row and logs the email;
  - the approve link is refused for a non-owner and works for the owner;
  - the account then signs in and gets a join link that admits someone;
  - a tampered or expired cookie gets 403.

Done as (2026-11-30), on `pnpm preview:worker` with a real Google account removed from the local
allowlist and database:

- **Fixed on the way:** a refused sign-in landed on Better Auth's own `/api/auth/error` page,
  because `signIn.social` never passed `errorCallbackURL` (an old bug: the "not allowed" message
  never showed either). It now passes the same path as `callbackURL`. The message is now "You are
  not an active member of Jot."
- **Request:** refused, Request access showed the account's email; pressing it saved a pending row
  and wrote the email (`.wrangler/tmp/email/`, local only) with the approve link.
- **Approve:** the owner approved on `/access/<id>`; the account then signed in.
- **Cookie:** a forged or missing `jot-refused` cookie gets 403.

- [x] **4.3** Production, after 0.2: a real outside account goes through the whole flow,
      and the email arrives.

## Phase 5: docs

- [x] **5.1** `docs/project-context.md`:
  - §8: an original user is an email on the list, or an approved request.
  - §10: a checkbox.
  - §12: a "Request access" row. Note that this email is owner
    notification through free Email Routing, not sharing by email (that row stays "no").
- [x] **5.2** README setup: Email Routing, the verified destination, `OWNER_EMAIL`. Also fix its
      stale "leave it in Testing" step: the consent screen is in production.
- [x] **5.3** This plan: tick, set status to done.

## Phase 6: removed users can ask again

**Gap.** The sign-up hook only runs when an account is created. Someone removed from
`ALLOWED_EMAILS` (or whose approved row is deleted) after signing up keeps the account: Google
sign-in still succeeds and the app opens, but the Worker refuses every socket and API call
(`getUser` in `gate.ts`), so nothing syncs and nothing explains why. They never see Request
access.

**Fix.** Refuse the sign-in itself, the same way as a refused sign-up:

- Better Auth `databaseHooks.session.create.before` (`worker/src/auth/auth.ts`) runs on every
  sign-in. It looks up the user and returns `false` unless `isActiveUser` (an original user or an
  invited one). Returning `false` makes Better Auth skip the session and send the browser back
  with `?error=unable_to_create_session` (checked in Better Auth 1.7.19 source), so the login
  screen shows "You are not an active member of Jot."
- On refusal it calls the same `onRefused` callback, so `index.ts` sets the `jot-refused` cookie and
  Request access appears. Nothing new in `access.ts`, the page or the email: the request upserts by
  email, and approving makes the email an original user, so the existing account signs in again
  with its notes.
- A new account made through a join link is unaffected: `user.create.after` records the join
  (`invited_users`) before the session is created.
- Sessions already open stay until they end. Revoking someone therefore also means deleting their
  `session` rows (D1 console); the docs say so.

- [x] **6.1** `session.create.before` hook with `isActiveUser` and `onRefused`.
- [x] **6.2** Check on `pnpm preview:worker`: an existing account taken off the local
      `ALLOWED_EMAILS` (session deleted) is refused with Request access; after approval it signs in
      and sees its old notes; an original user, an invited user and a new join-link sign-up still
      get in. `pnpm check`.
      Done as (2026-11-30): `session.create.before` in `auth.ts` looks up the user, allows an active
      one, and otherwise also allows a live join cookie (Better Auth may record a new join in
      `invited_users` only after the session is made); anything else calls `onRefused` and returns
      `false`. Checked by the owner on `pnpm preview:worker`: an existing account with its approval
      deleted was refused with Request access, approved, then signed in to the same account; the owner
      still signs in. Not checked: an invited user and a new join-link sign-up.

- [ ] **6.3** Docs: project-context §8 (drop the gap sentence; revoking deletes the sessions too),
      README revoke line. Tick, status done.
