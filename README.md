# Book the Look

A full-stack booking demo for an invented hair studio (braids, cornrows, locs, natural hair). Built as a portfolio project.

**Live:** https://bookthelook.fsdportfolio.com

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| Front end | React + TypeScript, built with Vite | Fast dev server, type safety |
| API | Hono on Cloudflare Workers | Small, fast router that runs on Cloudflare's edge |
| Database | Cloudflare D1 (SQLite) | Free tier, never sleeps, SQL constraints prevent double-booking |
| Hosting | One Cloudflare Worker serves the site and `/api/*` | One deploy, one config, free |
| App | PWA (installable on phones) | Coming in phase 3 |

## Run locally

```
npm install
npm run dev
```

Open http://localhost:5173. The API is at http://localhost:5173/api/health.

## Deploy

```
npx wrangler login
npm run deploy
```

## Project layout

```
src/         React front end
worker/      API (Cloudflare Worker + Hono)
shared/      Types and logic used by both sides
migrations/  Database schema (D1)
public/      Logo and static files
archive/     First plain-JavaScript prototype (kept for reference)
```

## Roadmap

- [x] Phase 0: React + Worker skeleton deployed
- [ ] Phase 1: Services, availability calendar, guest booking, double-booking protection
- [ ] Phase 2: Admin sign-in, dashboard, owner-controlled availability
- [ ] Phase 3: PWA, design polish, gallery
- [ ] Phase 4: Email notifications and reminders
- [ ] Phase 5: Help centre (scripted answers + AI)
- [ ] Phase 6: Customer accounts
