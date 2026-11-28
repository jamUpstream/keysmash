# KEYSMASH

An offline-first typing test with a neo-brutalist default and a live playful theme.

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
npm run typecheck
npm run lint
npm run build
```

## Milestone F verification

Measured against the production home page on November 28, 2026:

- Lighthouse performance: 100
- Lighthouse accessibility: 100
- Offline browser flow: reload, complete test, results, and retained local stats passed with zero console errors
- Manifest and service worker endpoints: HTTP 200 with the expected content types and no-cache service-worker header

Online features remain disabled unless `NEXT_PUBLIC_ONLINE_FEATURES=true` is configured in a later milestone.
