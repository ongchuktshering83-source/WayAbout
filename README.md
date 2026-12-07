# Wayabout Bhutan

React (Vite) front end + Node.js (Express) API.

```
client/            React app (Vite)
  public/assets/   photos, logo, hero video, fonts
  src/pages/       Home, Tour (/tour/:slug), Terms (/terms), Privacy (/privacy), Refunds (/refunds)
  src/components/  header, menu, loader, footer, sideways rails, links
  src/admin/       admin dashboard (lazy-loaded at /admin)
  src/site/        shared behaviour (smooth scroll, page transitions) and data loading
  src/style.css    the original stylesheet
server/            Express API
  src/routes/      content (journeys, places), forms (enquiries, newsletter), admin
  src/auth.js      admin sign-in
  data/            JSON storage: journeys.json, places.json, settings.json, pages.json, footer.json, enquiries.json, subscribers.json
legacy-static/     the original HTML/CSS/JS site, kept for reference (incl. original camera files)
```

## Run

```
npm run install:all     # first time only
npm run dev             # API on http://localhost:5000, site on http://localhost:5173
```

Production: `npm run build` then `npm start` — the API server also serves the built site on port 5000 (`PORT` to change).

## API

| Method | Path | |
|---|---|---|
| GET | `/api/journeys` | all published journeys, in order |
| GET | `/api/journeys/:slug` | one journey plus the next one |
| GET | `/api/places` | map places used for journey routes |
| GET | `/api/settings` | company details and policy values (footer, policy pages) |
| POST | `/api/enquiries` | 5-step trip planner submission |
| POST | `/api/subscribers` | newsletter sign-up |

Journey prices: set `baseUsd` / `baseInr` and each tier's `usdPerNight` / `inrPerNight` in `server/data/journeys.json`. Until then the page shows "quoted on request".

Company details: fill in `server/data/settings.json` (legal name, licence, email, phone, governing law, retention, refund schedule). Until a value is set, the site shows a highlighted "[to be confirmed: …]" marker in its place.

Fonts: Jost and Cormorant Garamond, SIL Open Font License 1.1 — licence texts in `client/public/assets/fonts/`.

## Admin

Open `/admin` (http://localhost:5173/admin in dev). Sign in with the shared password set as `ADMIN_PASSWORD` in `server/.env` (12+ characters; copy `server/.env.example` to start). Without it, admin sign-in is switched off. Changing the password signs everyone out.

- **Enquiries**: trip planner submissions, status (new → contacted → quoted → booked → closed), internal notes, delete on a data-removal request.
- **Subscribers**: newsletter list, CSV export, delete on unsubscribe.
- **Policy pages**: the wording of Terms, Privacy and Refunds (`pages.json`). Saving moves the "last updated" date to today unless unticked.
- **Footer**: tagline, newsletter text, link columns and bottom line (`footer.json`).
- **Company details**: everything in `settings.json`, including the refund schedule.
- **Journeys**: edit, create (new journeys start hidden), publish/hide, reorder, delete. Photos are picked from `client/public/assets/img/`; add new photo files there first.

Security: HTTP-only signed cookie for 12 hours; 5 wrong passwords lock sign-in from that address for 15 minutes. In production run behind HTTPS (the cookie is marked Secure when `NODE_ENV=production`).
