# Book the Look

[![CI](https://github.com/DamiA0/bookthelook/actions/workflows/ci.yml/badge.svg)](https://github.com/DamiA0/bookthelook/actions/workflows/ci.yml)

A full-stack booking site for an invented hair studio (braids, cornrows, locs, natural hair), built as a portfolio project. It covers the whole journey: a customer picks a style, books a free time, and gets emails and texts, while the owner reviews requests, messages customers and controls their own availability.

**Live demo:** https://bookthelook.fsdportfolio.com · Runs entirely on free tiers.

![Booking page: service, add-ons, calendar with unavailable days crossed out, live price summary](docs/screenshots/booking.webp)

## What it does

**For customers**
- Browse services with prices, lengths and add-ons. Some add-ons have a set price and some are "priced at appointment".
- A gallery with one column per style family, with filters and a lightbox.
- A calendar where unavailable days are greyed out with an X, and only start times that actually fit are shown.
- Free account to book. Choices made while signed out are kept through sign-up.
- An email when the request is received, then an email and a text when it is confirmed or declined, and a reminder the day before.
- My bookings, with self-cancel (any time while pending, or up to 48 hours before once confirmed).
- A help chat: instant scripted answers, plus an AI that only answers from the studio's real data.
- Installable on a phone as an app (PWA).

**For the studio owner**
- Confirm or decline requests with a note. Confirming locks the time.
- Upcoming, all bookings, and a log of every email and text sent.
- Send a custom message to a customer by email, text or both.
- Set weekly hours and days off. The calendar updates straight away.

| | |
| --- | --- |
| ![Owner dashboard with requests to review](docs/screenshots/dashboard-requests.webp) | ![Customer's booking page with their texts and emails](docs/screenshots/customer-inbox.webp) |
| ![Owner's message log](docs/screenshots/dashboard-messages.webp) | ![Owner's availability settings](docs/screenshots/dashboard-availability.webp) |

<p>
  <img src="docs/screenshots/mobile-calendar.webp" width="250" alt="Calendar on a phone">
  <img src="docs/screenshots/mobile-my-bookings.webp" width="250" alt="My bookings on a phone">
  <img src="docs/screenshots/mobile-help.webp" width="250" alt="Help chat answering with AI on a phone">
</p>

## Engineering highlights

- **No double-booking, guaranteed by the database:** each booking claims its 30-minute blocks in a table whose primary key is the block, inside one transaction. Five simultaneous requests for one slot: one wins, four are told politely.
- **One pricing function for both sides:** the page and the API share `shared/pricing.ts`, so the price shown is always the price saved.
- **Security:** salted PBKDF2 passwords, HttpOnly SameSite cookies, separate signing keys for customers and the owner, sign-in lockout, CSRF origin checks, escaped email content, masked contact details, and users only ever see their own bookings.
- **AI that can't be talked off-script:** answers are grounded in live database facts, limited per visitor and per day, and links are restricted to the site's own pages.
- **Reliable reminders:** an hourly cron job marks each booking with `UPDATE ... RETURNING` before sending, so no reminder goes out twice.
- **Tested and checked automatically:** 41 unit tests, plus a type-check and production build on every push (GitHub Actions).

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| Front end | React + TypeScript, built with Vite | Fast dev server, type safety |
| API | Hono on Cloudflare Workers | Small, fast router that runs on Cloudflare's edge |
| Database | Cloudflare D1 (SQLite) | Free tier, never sleeps, SQL constraints prevent double-booking |
| Hosting | One Cloudflare Worker serves the site and `/api/*` | One deploy, one config, free |
| App | PWA via vite-plugin-pwa (Workbox) | Installable on phones; the app shell and service list work offline |
| Email | Resend (free tier, 100 a day) | Simple HTTP API that works from Workers |
| Texts | On-site demo inbox | There's no free SMS service; the code has one function to swap for a paid one |
| Reminders | Cloudflare Cron Trigger (hourly) | Free, built into Workers |
| Help assistant | Scripted FAQ + Workers AI (Gemma 4) | Instant free answers first, AI only when needed, inside the free allowance |

## How double-booking is prevented

Each day is split into 30-minute blocks. A booking claims every block it covers as a row in `booking_slots`, whose primary key is `(date, slot_min)`. The booking and its blocks are written in one D1 batch (a transaction), so if two people book overlapping times at the same moment, the database accepts one and rejects the other. The API turns that rejection into a friendly "someone just booked that time" message. Tested by firing 5 simultaneous requests for one slot: 1 succeeds, 4 are rejected.

## Availability

Greyed-out calendar dates come from the owner's own schedule: their weekly working hours (`weekly_hours`), one-off days off (`time_off`), and days with no room left for the chosen service. The owner edits these from the Availability tab of the dashboard.

## Add-ons

Each service lists the add-ons it offers. An add-on either has a set price or is "priced at appointment", and some add extra time (for example, waist length adds an hour).

- The booking page sends the chosen add-ons when it asks for free times, so a longer appointment only gets start times it fits into.
- One shared function (`shared/pricing.ts`) works out the total and the length. The page uses it to show the price, and the API uses it to save the booking, so the two always match.
- Add-ons are copied onto the booking with their price at that moment, so changing a price later doesn't rewrite past bookings.

## Gallery

`/gallery` has one column per category (braids, cornrows, twists, locs, natural).

- Filter by category, then by a single service. The filter is kept in the URL, so filtered views can be shared.
- Tap a look to open it larger, with Previous/Next and "Book this look".
- On phones, each category becomes a row you swipe sideways.

## Emails and texts

| When | Email | Text |
| --- | --- | --- |
| Booking requested | "We've received your request" | No |
| Owner confirms, declines or cancels | Yes, with the owner's note | Yes |
| Day before a confirmed appointment | Reminder | Reminder |
| Owner writes a message | Optional | Optional |

- Every message is saved in a `messages` table, and customers see theirs on their booking page.
- On that page, email and phone numbers are partly hidden. Email bodies are shown in a sandboxed iframe, and customer input is escaped before it goes into an email.
- Real emails are sent only when the `RESEND_API_KEY` secret is set. Without it, emails only appear in the on-site inbox.
- Because anyone can type any address into a public demo, real emails are capped at 5 per address and 80 in total per day.
- The reminder job runs hourly. Between 10:00 and 20:00 studio time, it sends reminders for tomorrow's confirmed appointments.
- The job marks each booking with `UPDATE ... RETURNING` before sending, so each reminder goes out once.
- To test the reminder job locally, run `curl "http://localhost:5173/cdn-cgi/handler/scheduled"`.

To send real emails:

1. Create a free Resend account and verify the domain `bookthelook.fsdportfolio.com` by adding the DNS records Resend shows in Cloudflare.
2. Create an API key in Resend.
3. Run `npx wrangler secret put RESEND_API_KEY` and paste the key.

## Customer accounts

Customers need a free account to book. Their name, email and phone come from the account, not from the booking form.

- **Sign up / sign in** at `/account/signup` and `/account/login`. If someone starts booking while signed out, their choices (service, add-ons, date, time, message) are saved in the browser and restored after they sign in.
- **My bookings** (`/account`) lists upcoming and past bookings, each with a link to its messages.
- **Cancel:** requests can be cancelled any time before they start, and confirmed appointments up to 48 hours before. The rule lives in `shared/time.ts` and is checked on the server. Cancelling frees the time and sends a "you cancelled" email and text, and the studio sees "by customer" on the booking.

Security:

- Passwords are hashed with PBKDF2 and a random salt per user.
- The session token is kept in an HttpOnly, SameSite=Strict cookie for 30 days. It is signed with a key that is separate from the admin one, so a customer session can never open the dashboard.
- A wrong email takes as long to reject as a wrong password, and five failed sign-ins lock that IP out for 15 minutes.
- Requests from other websites are blocked (CSRF origin check).
- One customer's bookings look "not found" to anyone else.

Not included yet (noted for later): email verification and password reset.

## Help assistant

The **Help** button opens a chat panel on every customer page.

1. **Scripted answers first.** 15 common questions (deposit, cancelling, parking, preparation and so on) are matched in the browser by weighted keywords (`shared/faq.ts`). They're instant and free. The opening hours answer uses the live hours.
2. **AI for everything else.** `POST /api/help` sends the question to Workers AI (`@cf/google/gemma-4-26b-a4b-it`), together with facts read from the database on every request: services, prices, add-ons, hours, days off and the FAQ policies.

The AI is told to:

- answer only from those facts and say "not sure" rather than guess
- stay on topic and ignore attempts to change its rules
- keep answers short

Safety and cost:

- A visitor can ask up to 20 AI questions a day, and 300 a day are allowed in total, which stays inside the free AI allowance.
- Questions are capped at 300 characters, and only the last 6 turns of conversation are sent.
- Links in AI answers are limited to the site's own pages. The panel renders answers as plain text, never as HTML.
- If the AI fails or a limit is hit, the visitor is given the studio's phone number.

## Admin (Studio)

Sign in at `/admin`. The dashboard has:

- **Requests:** confirm or decline pending bookings, with an optional note. Declining releases the time.
- **Upcoming:** confirmed appointments grouped by day, with Cancel (also releases the time).
- **All bookings:** search and filter by status.
- **Message:** on any booking, send your own message by email, text or both.
- **Messages:** every email and text sent, with a preview.
- **Availability:** set weekly working hours and add or remove days off. The customer calendar and the footer update straight away.

Security:

- Only a salted PBKDF2 hash of the password is stored, as a Worker secret.
- After signing in, the browser holds a signed token (JWT) in an HttpOnly, Secure, SameSite=Strict cookie that lasts 8 hours.
- Every `/api/admin` route checks that token on the server.
- Five failed sign-ins from one IP address lock that address out for 15 minutes.
- Admin requests from other websites are rejected (Origin check).
- Status changes are guarded in SQL (`WHERE status IN (...)`), so a double click can't confirm or cancel twice.

## Run locally

```
npm install
npm run db:migrate:local
npm run admin:password -- --local   # choose a local admin email and password
npm run dev
npm test
```

Set the live admin login (stored as Cloudflare secrets):

```
npm run admin:password
```

Open http://localhost:5173. The API is at http://localhost:5173/api/health.

## Deploy

```
npx wrangler login
npm run deploy
```

## Automatic checks and deploys (GitHub Actions)

`.github/workflows/ci.yml` runs on every push and pull request:

1. `npm ci`
2. `npm test` (unit tests)
3. `npm run build` (type-checks the front end and the Worker, then builds)

On pushes to `main` it can also deploy, but only once you add two repository secrets (Settings → Secrets and variables → Actions):

- `CLOUDFLARE_API_TOKEN`: create one in Cloudflare (My Profile → API Tokens) from the **Edit Cloudflare Workers** template, and add **D1: Edit** permission so migrations can run.
- `CLOUDFLARE_ACCOUNT_ID`: shown on the Workers overview page.

Without them, the deploy step is skipped with a note, and you deploy from your own computer as above.

## Screenshots

The images in `docs/screenshots` are made by a script, so they can be refreshed after any design change:

```
npm run dev            # in one terminal
npm run screenshots    # in another
```

It clears the **local** test database, creates realistic bookings through the real API, then uses headless Edge or Chrome to capture desktop and phone views.

## Project layout

```
src/         React front end
worker/      API (Cloudflare Worker + Hono)
shared/      Types and logic used by both sides
migrations/  Database schema (D1)
public/      Logo, style photos and static files
tests/       Unit tests (Vitest)
scripts/     Admin password setup and screenshot tools
docs/        README screenshots
.github/     CI workflow
archive/     First plain-JavaScript prototype (kept for reference)
```

## Roadmap

- [x] Phase 0: React + Worker skeleton deployed
- [x] Phase 1: Services, availability calendar, guest booking, double-booking protection
- [x] Phase 2: Admin sign-in, dashboard, owner-controlled availability
- [x] Phase 3: PWA, add-ons, gallery
- [x] Phase 4: Email and text notifications, owner messages, day-before reminders
- [x] Phase 5: Help assistant (scripted answers + AI)
- [x] Phase 6: Customer accounts (sign up to book, My bookings, self-cancel)
- [x] Phase 7: CI with GitHub Actions, optional auto-deploy, portfolio README

Ideas for later: email verification and password reset, real SMS (one function to swap), deposits with Stripe test mode, and end-to-end browser tests in CI.
