# KEYSMASH

An offline-first typing test with a neo-brutalist default and a live playful theme.

See [AUDIT.md](AUDIT.md) for the final findings, fixes, verification evidence, and remaining manual acceptance checks.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

For production and PWA checks:

```bash
npm run build
npm run start
```

The production build registers `/sw.js`, caches the test and local app shell, and exposes the install manifest at `/manifest.webmanifest`. Guest results remain in IndexedDB and settings remain in localStorage while offline.

## Quality checks

```bash
npm test
npx playwright install chromium # first browser-test run only
npm run test:e2e
npm run typecheck
npm run lint
npm run build
```

## Milestone F verification

Measured against the production home page on November 28, 2026:

- Lighthouse home: performance 99, accessibility 100, best practices 100
- Lighthouse stats: accessibility 96 before the empty-state contrast correction in this hardening release
- Offline browser flow: reload, complete test, results, and retained local stats passed with zero console errors
- Manifest and service worker endpoints: HTTP 200 with the expected content types and no-cache service-worker header

## Online features (optional)

The app remains a complete local-first typing test when the flag is off. A flag-off production build renders no auth or leaderboard UI and makes zero Supabase requests.

```bash
NEXT_PUBLIC_ONLINE_FEATURES=true
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
```

Apply the committed schema to a linked project with:

```bash
npx supabase link --project-ref your-project-ref
npx supabase db push --remote
```

Only the publishable key belongs in the app. Do not add a secret/service-role key: authenticated submissions call the RLS-protected `submit_typing_result` database function, which binds ownership to `auth.uid()` and performs leaderboard validation server-side.

Email/password auth works after the three environment variables are set. To enable Google and GitHub, create OAuth apps with Supabase's provider callback URL, enable each provider in Supabase Auth, and add these application redirect URLs:

- Local: `http://localhost:3000/auth/callback`
- Vercel: `https://YOUR_DOMAIN/auth/callback`

For Vercel, add the same three environment variables for Production and Preview, add each deployed callback URL to Supabase's redirect allow list, then build normally. Logout retains the local IndexedDB copy; the Settings “Clear local data” action never deletes synced account rows.

## Milestone G verification

- Live migration applied to Supabase project `zppqscauetaasszczdwo` on November 29, 2026.
- Public daily/all-time 15s/60s views return successfully; anonymous RPC submission is denied.
- Authenticated results queue in IndexedDB, retry with capped exponential backoff, dedupe remotely, and merge back into local history.
- Server anti-cheat checks duration, speed caps, metric relationships, monotonic timing, timing variance, and minimum timing data before leaderboard insertion.
- `npm test`, Playwright Chromium flows, strict typecheck, lint, production build, browser smoke checks, and flag-off zero-network verification pass.
- Latest production audit before this hardening release: home performance 99, accessibility 100, best practices 100; stats accessibility 96 from the now-corrected empty-state contrast.
