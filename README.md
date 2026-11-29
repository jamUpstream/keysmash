<p align="center">
  <img src="public/readme/keysmash-promo.png" alt="KEYSMASH promotional artwork showing the typing test surrounded by colorful keyboard keys" width="100%" />
</p>

<h1 align="center">KEYSMASH</h1>

<p align="center">
  <strong>TYPE FAST. LOOK GOOD.</strong><br />
  An offline-first typing test with loud visuals, serious measurements, and no login wall.
</p>

<p align="center">
  <a href="https://keysmash-type.vercel.app"><strong>PLAY NOW</strong></a>
  &nbsp;•&nbsp;
  <a href="#run-it-locally">RUN LOCALLY</a>
  &nbsp;•&nbsp;
  <a href="#optional-online-features">ONLINE SETUP</a>
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-111111?style=flat-square" />
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square" />
  <img alt="PWA offline ready" src="https://img.shields.io/badge/PWA-offline_ready-B6F23A?style=flat-square&labelColor=111111" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-Vitest_%2B_Playwright-FF4FA3?style=flat-square&labelColor=111111" />
</p>

## Smash the usual typing test

KEYSMASH is a keyboard-first typing test built for instant practice. Guests get the complete product: every core mode, local results, personal bests, statistics, themes, settings, and offline support. Accounts only add cross-device sync and competition.

- **Four modes:** timed tests, word counts, original quotes, and target-free zen typing.
- **Real typing behavior:** correct, incorrect, extra, and missed characters; word-aware backspace; smooth line scrolling; pause on focus loss.
- **Useful results:** WPM, raw WPM, accuracy, consistency, character counts, per-second charts, personal bests, and shareable result cards.
- **Local by default:** IndexedDB history, local settings, installable PWA, and offline typing.
- **Two personalities:** tactile neo-brutalism and a softer playful theme, each with five color variants.
- **Optional competition:** Supabase auth, sync, public 15s and 60s leaderboards, offline queues, deduplication, RLS, and server-side score checks.

<p align="center">
  <img src="public/readme/keysmash-app.png" alt="KEYSMASH neo-brutalist typing test screen" width="100%" />
</p>

## Test modes

| Mode | Presets | Notes |
| --- | --- | --- |
| Time | 15, 30, 60, 120 seconds, custom | Live timer and WPM |
| Words | 10, 25, 50, 100 words, custom | Deterministic seeded targets |
| Quote | Short, medium, long | Original quotes written for KEYSMASH |
| Zen | Free typing | Finish with <kbd>Shift</kbd> + <kbd>Enter</kbd> |

Word tests support punctuation, numbers, `english-200`, `english-1k`, and a code-oriented list. The engine is headless TypeScript with deterministic generation and no React imports.

## Run it locally

Requirements: Node.js 20 or newer and npm.

```bash
git clone https://github.com/jamUpstream/keysmash.git
cd keysmash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Online features are disabled by default, so the app runs without accounts, Supabase, or any network service.

For a production build:

```bash
npm run build
npm run start
```

## Optional online features

KEYSMASH uses Supabase for its included auth, result sync, profiles, and leaderboard implementation. The committed `supabase/` directory is intentionally kept because it contains the reproducible schema, database functions, RLS policies, and security tests required by that implementation.

Copy `.env.example` to `.env.local` and provide your own project values:

```bash
NEXT_PUBLIC_ONLINE_FEATURES=true
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
```

Apply the database migrations:

```bash
npx supabase link --project-ref your-project-ref
npx supabase db push --remote
```

Only a publishable key belongs in the client. Never expose a service-role key. For Google or GitHub OAuth, enable the provider in Supabase Auth and allow these application callbacks:

```text
http://localhost:3000/auth/callback
https://YOUR_DOMAIN/auth/callback
```

Want another backend? The typing UI depends on storage interfaces rather than Supabase components. Replace the remote implementation under `src/data/remote/` and keep the engine and screens unchanged.

## Stack

- Next.js 16 and React 19
- TypeScript in strict mode
- CSS Modules plus shared CSS-variable theme tokens
- IndexedDB through `idb`, with localStorage for settings
- Supabase JS for optional online features
- Vitest and Playwright
- PWA manifest and service worker

## Project map

```text
src/
├── app/                 routes, API handlers, metadata
├── components/          shell, themes, command palette, PWA
├── core/                typing engine, metrics, generation, word lists
├── data/                local and remote storage adapters
├── features/            typing, results, stats, settings, auth
└── styles/              shared design tokens
supabase/
├── migrations/          schema, RLS, RPCs, leaderboard hardening
└── tests/               database security checks
```

## Quality checks

```bash
npm test
npm run typecheck
npm run lint
npm run build

# First browser-test run only
npx playwright install chromium
npm run test:e2e
```

## Privacy and score integrity

- Guest data stays in the current browser and disappears if that browser data is cleared.
- Logging out keeps the local copy. Only **Clear local data** removes it.
- Shared result links contain display-only score data, never keystrokes or account data.
- Leaderboard submission requires authentication and passes database-side duration, metric, timing, and deduplication checks.
- Turning the online feature flag off removes auth and leaderboard UI and prevents Supabase requests.

## Inspiration and originality

KEYSMASH is an independent project inspired by [Monkeytype](https://monkeytype.com/), particularly its fast keyboard-first flow, focused test experience, and depth of typing options.

KEYSMASH uses its own name, logo, visual system, interface implementation, source code, word lists, quotes, sounds, and written copy. It is not affiliated with, endorsed by, or sponsored by Monkeytype.

---

<p align="center"><strong>READY? SMASH SOME KEYS.</strong></p>
