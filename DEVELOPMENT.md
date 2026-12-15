# Howology Web

The web version of Howology. It talks to the same `/v1` API as the iOS and
Android apps, so one account moves between all three.

Stack: Vite, React 19, TypeScript, Tailwind CSS v4, React Router, TanStack Query,
Zustand, Radix primitives, Motion.

## Run it

```bash
cd howology-web
npm install
npm run dev
```

Open http://localhost:5173. The dev server proxies `/v1` to an API, so the
browser never makes a cross-origin call and no CORS setup is needed.

| Which API | How |
|---|---|
| Live (default) | nothing to set |
| Local backend | `VITE_PROXY_TARGET=http://localhost:3010 npm run dev` |

Copy `.env.example` to `.env.local` to keep a setting.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with the API proxy |
| `npm run build` | Typecheck, then build to `dist/` (installable PWA) |
| `npm run preview` | Serve the built `dist/` on port 4173, with the same API proxy |
| `npm test` | Unit tests (game rules, API client, stream parsing) |
| `npm run typecheck` | TypeScript only |

## How it is laid out

```
src/
  api/        HTTP client (token refresh, SSE over POST), response types, queries
  auth/       Token storage and the sign-up / sign-in / sign-out service
  game/       The app's rules, ported from the iOS source: energy, XP, streak,
              quiz session, grading, learning path, event outbox, sync
  app/        Start-up sequence, app shell, overlays, command palette
  design/     Tokens, Pip the mascot, shared components
  content/    Lesson block renderer, diagrams, simulations
  features/   One folder per screen
```

`game/` has no React in it. Each file names the Swift file it was ported from;
when the app's rules change, that is the place to change them here.

## Subscriptions are in test mode

There is no payment provider on the web yet. The paywall calls
`POST /v1/billing/verify-web`, which grants a Sandbox subscription and takes no
money. Those routes only exist when the backend runs with
`BILLING_WEB_MOCK=true`; a setting on the backend, which is not in this repository. Without the
flag the paywall says test subscriptions are not switched on.

## Sign in with Google

Set `VITE_GOOGLE_CLIENT_ID` to a Google OAuth **web** client id and add the same
id to the backend's `GOOGLE_CLIENT_IDS`. The button stays hidden until then.

## Deploying

See [DEPLOY.md](DEPLOY.md).

## Not on the web

Ads and rewarded-ad gems, push notifications, the 3D model viewer and Sign in
with Apple are app-only for now. Duels and lesson narration follow the server's
feature flags, which are off.
