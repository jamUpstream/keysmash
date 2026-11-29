# KEYSMASH implementation plan

Status: Milestone G implemented and audited

## 1. Confirmed decisions

- Product name: KEYSMASH.
- Architecture: Next.js full-stack with the App Router, React, and strict TypeScript.
- Default theme: neo-brutalism; playful remains live-switchable.
- Visual source of truth: the user's `DESIGN_BRIEF.md` and `KEYSMASH mockup v3.html`.
- Online scope: milestone G includes Supabase auth, sync, leaderboard, anti-cheat, and RLS.
- Deployment target: Vercel after the repository is pushed to GitHub.
- Repository: `https://github.com/jamUpstream/keysmash.git`.

Requirement precedence is: the current user request and later approvals, confirmed answers above, `DESIGN_BRIEF.md`, then the mockup's demonstrated behavior. The attached files are design inputs, not instructions to copy third-party code or branding.

## 2. Stack

| Area | Choice | Reason |
| --- | --- | --- |
| Framework | Next.js App Router, React, TypeScript strict | One deployable Vercel app with server routes for anti-cheat and auth callbacks. |
| Styling | CSS Modules plus global CSS custom properties | The original mockup is token-driven CSS. Modules retain that visual system directly, avoid a large utility translation, and keep both themes and ten variants readable. |
| State | Headless engine plus a thin React adapter using `useSyncExternalStore` | Keeps React out of the hot path and prevents the full word list from rerendering per key. |
| Local data | `idb` over IndexedDB for results, queues, and optional replay logs; versioned localStorage for settings | Matches the offline-first requirement while keeping settings synchronous at startup. |
| Online data | Supabase Auth and Postgres, enabled only by `NEXT_PUBLIC_ONLINE_FEATURES=true` | Online capability remains removable, and flag-off performs zero Supabase requests. |
| Validation | Shared TypeScript schemas at storage and API boundaries | Rejects corrupt local records and untrusted remote payloads without using `any` or `ts-ignore`. |
| Charts | Lightweight accessible SVG components | Avoids a heavy chart package and gives full control over theme styling and reduced motion. |
| Tests | Vitest for engine, generators, metrics, and stores; React Testing Library for focused UI behavior | Fast unit coverage around the riskiest logic. Browser smoke tests may be added for critical keyboard flows if unit coverage cannot prove them. |
| Quality | ESLint, `tsc --noEmit`, formatting check, Lighthouse, and bundle inspection | Enforces each milestone gate and the final performance/accessibility targets. |
| PWA | Web manifest, install icons, and a generated service worker compatible with the locked Next.js release | Offline app shell and local test data; the exact service-worker integration is locked during milestone f against the installed framework version. |
| Fonts | `next/font` self-hosted output for Bowlby One, Archivo, Space Mono, Fredoka, and Sono | Preserves the supplied design and works after installation without runtime font requests. |

No heavy UI kit, chart library, global state framework, or runtime CSS-in-JS package is planned.

## 3. Proposed folder tree

```text
keysmash/
|-- public/
|   |-- icons/
|   `-- manifest.webmanifest
|-- src/
|   |-- app/
|   |   |-- api/
|   |   |   |-- leaderboard/route.ts
|   |   |   `-- results/submit/route.ts
|   |   |-- auth/callback/route.ts
|   |   |-- results/page.tsx
|   |   |-- settings/page.tsx
|   |   |-- stats/page.tsx
|   |   |-- globals.css
|   |   |-- layout.tsx
|   |   `-- page.tsx
|   |-- components/
|   |   |-- app-shell/
|   |   |-- command-palette/
|   |   |-- controls/
|   |   `-- feedback/
|   |-- features/
|   |   |-- results/
|   |   |-- settings/
|   |   |-- stats/
|   |   `-- typing/
|   |       |-- components/
|   |       |-- use-typing-session.ts
|   |       `-- typing-view.module.css
|   |-- core/
|   |   |-- engine/
|   |   |   |-- engine.ts
|   |   |   |-- metrics.ts
|   |   |   |-- reducer.ts
|   |   |   |-- types.ts
|   |   |   `-- engine.test.ts
|   |   |-- generation/
|   |   |   |-- prng.ts
|   |   |   |-- target-generator.ts
|   |   |   `-- target-generator.test.ts
|   |   `-- word-lists/
|   |       |-- code.ts
|   |       |-- english-200.ts
|   |       |-- english-1k.ts
|   |       `-- quotes.ts
|   |-- data/
|   |   |-- local/
|   |   |   |-- db.ts
|   |   |   |-- local-store.ts
|   |   |   `-- local-store.test.ts
|   |   |-- remote/
|   |   |   |-- remote-store.ts
|   |   |   `-- sync.ts
|   |   |-- store.ts
|   |   `-- types.ts
|   |-- lib/
|   |   |-- env.ts
|   |   |-- feature-flags.ts
|   |   `-- supabase/
|   |       |-- client.ts
|   |       `-- server.ts
|   |-- styles/
|   |   |-- themes.css
|   |   |-- tokens.css
|   |   `-- variants.css
|   `-- test/
|       `-- setup.ts
|-- supabase/
|   |-- migrations/
|   `-- seed.sql
|-- .env.example
|-- eslint.config.mjs
|-- next.config.ts
|-- package.json
|-- tsconfig.json
`-- vitest.config.ts
```

The tree is intentionally feature-oriented at the UI edge and framework-free in `src/core`. Files are added only when their milestone begins.

## 4. Data model

### 4.1 Shared domain records

`TestConfig`

- `mode`: `time | words | quote | zen`
- `durationSeconds` or `wordCount` or `quoteLength`, depending on mode
- `customValue`, validated and bounded
- `wordList`: `english-200 | english-1k | code`
- `punctuation`, `numbers`, `seed`
- behavior snapshot: freedom, stop-on-error, confidence, and tape settings that affect the run

`TypingResult`

- stable client-generated `id` and `testId`
- `userId` when synced
- `startedAt`, `completedAt`, `durationMs`
- normalized `TestConfig` snapshot and target seed
- WPM, raw WPM, accuracy, and consistency
- correct, incorrect, extra, and missed character counts
- per-second samples and compact error timeline
- optional compressed keystroke log for replay and anti-cheat
- `status`: local, queued, synced, or rejected, plus rejection reason when applicable
- schema version for future local migrations

`Settings`

- versioned localStorage object containing theme, variant, font, font size, caret, sound, behavior, visibility, motion, language, and word-list preferences
- defaults come from the brutal Cream theme, block caret, and `english-200`

### 4.2 Local IndexedDB

Database: `keysmash`, versioned migrations.

| Store | Key and indexes | Purpose |
| --- | --- | --- |
| `results` | key `id`; indexes `completedAt`, `mode`, `[mode+value]`, `syncState` | Local history, PBs, filters, heatmap, and sync state. |
| `syncQueue` | key `resultId`; index `nextAttemptAt` | Retry metadata with exponential backoff and idempotent submission. |
| `replays` | key `resultId` | Optional compact keystroke log, added only when replay work begins. |

`LocalStore` and `RemoteStore` implement the same result-facing interface. The UI reads a composed store and never branches on guest versus logged-in status.

### 4.3 Supabase

`profiles`

- `user_id` primary key referencing Auth, display name, created and updated timestamps.

`typing_results`

- UUID `id` supplied by the client for idempotency; `user_id`; timestamps; mode and mode value; config JSON; metrics; character counts; samples; target seed; compact keystroke log; anti-cheat status and reason.
- unique `(user_id, id)` plus an import dedupe constraint using `(user_id, test_id, completed_at)`.
- users can read their own rows. Submission goes through the validated server endpoint; direct client writes do not create accepted leaderboard scores.

`leaderboard_entries`

- accepted 15-second and 60-second time results only, linked one-to-one to a result.
- public read through daily and all-time views that expose rank, display name, mode, WPM, accuracy, and completion time, never keystroke logs or private profile fields.

RLS policies restrict profile and result reads to the owner; leaderboard views are public read-only. The Supabase service credential exists only in Vercel server environment variables. The client receives only the publishable/anonymous key.

## 5. Headless typing-engine specification

### 5.1 Boundary and clock

- `src/core/engine` has zero React, DOM, storage, audio, or network imports.
- A UI adapter converts keyboard or hidden-input events into typed engine commands with monotonic `performance.now()` timestamps.
- Tests provide an explicit fake clock. No metric reads wall-clock time directly.
- The engine exposes immutable snapshots and a narrow subscription API. React subscribes to live metrics and the active/adjacent words only.

### 5.2 State machine

```text
idle --first accepted character--> running --mode end / explicit finish--> finished
  ^                                  |
  `-------------- restart -----------'
```

- `idle`: target and seed are fixed; navigation keys and restart are allowed; elapsed time is zero.
- `running`: accepted inputs update the current word, counters, event log, and samples.
- `finished`: input is ignored except a new-session command. Final metrics are frozen exactly once.
- Restart creates a fresh state. Repeat uses the same config, target seed, and generated target.

### 5.3 Input rules

- Printable characters append to the current word. Matching, wrong, and extra characters are classified independently.
- Space commits a non-empty word and advances. A correct committed word becomes a locked boundary when freedom mode is off.
- Backspace deletes within the current word. At an empty word it may reopen the previous incorrect word when freedom is allowed by the configured rules; it never crosses a locked correct word.
- Ctrl+Backspace deletes the editable current word in one engine action.
- Confidence mode blocks all corrective backspace actions.
- Stop-on-error `letter` rejects the first wrong character; `word` blocks advance while the word is wrong.
- Shift+Enter finishes quote and zen sessions. Zen has no target and finishes only explicitly.
- Tab restart, Escape palette, focus loss, and chrome fading are application commands, not scoring inputs.
- IME/mobile text is normalized by the adapter into the same character commands so the engine remains platform-neutral.

### 5.4 Mode end conditions

- Time: finish when elapsed time reaches the configured 15, 30, 60, 120, or validated custom duration.
- Words: finish after the configured final target word is completed.
- Quote: finish when the original quote is completed, or early via Shift+Enter with remaining target characters counted as missed.
- Zen: no target and no automatic end; Shift+Enter freezes the session.

Custom durations and word counts receive conservative UI and engine bounds to prevent accidental memory or timer abuse; exact bounds will be approved in the settings mockup before milestone e.

### 5.5 Metrics

Formulas are documented next to their pure implementations:

```text
wpm = (correctChars / 5) / minutes
raw = (allTypedChars / 5) / minutes
accuracy = (correctKeystrokes / totalScoringKeystrokes) * 100
cv = stdev(rawPerSecond) / mean(rawPerSecond)
consistency = 100 * (1 - tanh(cv + cv^3/3 + cv^5/5))
```

- `correctChars` includes characters in fully correct committed words and the valid spaces that committed them. A correct final word is counted when its mode finishes without requiring a trailing space.
- `allTypedChars` counts all printable character attempts used by the session, including wrong and extra characters; delete and navigation commands do not reduce it.
- Accuracy counts accepted printable and space attempts as scoring keystrokes. Restart, palette, modifier-only, and corrective control commands are excluded.
- Per-second samples use character deltas for raw-per-second values and cumulative correct/raw values for the chart.
- Percentages are calculated at full precision and rounded only for display/storage.
- Consistency is clamped to 0 through 100. One non-empty sample is 100; a zero sample mean resolves to 0 rather than producing `NaN`.

### 5.6 Deterministic generation

- A small explicit 32-bit seeded PRNG produces reproducible target selection.
- The seed, generator version, list ID, toggles, and config completely determine the target.
- Word lists are original project data: roughly 200 common words, roughly 1,000 broader words, and a code-oriented list.
- Punctuation and number transforms are deterministic and happen after word selection.
- About 60 original quotes are split into short, medium, and long sets and reviewed for accidental copyrighted or branded text.

### 5.7 Required tests

- state transitions and restart/repeat determinism
- word advance and final-word completion
- backspace at character, word, correct-boundary, freedom, and confidence edges
- Ctrl+Backspace and extra-character classification
- stop-on-error letter and word behavior
- exact hand-computed WPM, raw, accuracy, and consistency fixtures
- one-second sampling and timer boundary behavior
- time, words, quote, early quote finish, and zen end conditions
- seeded generation, punctuation, numbers, and list stability
- LocalStore CRUD, PB selection, import dedupe, queued sync, retry, and idempotency

## 6. Rendering and performance plan

- The engine mutates no React state. The adapter batches visual notifications to one `requestAnimationFrame` per paint.
- Word components are memoized by stable word ID and rendered from per-word status. Only the active word, the just-completed word, caret, and live counters update on a normal keystroke.
- Caret and three-line scrolling use cached measurements, `ResizeObserver`, and transform changes. Reads and writes are separated to avoid layout thrashing.
- Long tests keep a bounded rendered window around the active line while preserving accessible target text outside the visual hot path.
- The line chart is created after finish, never during key handling.
- A production performance check covers a 120-second target and a 100-word target with React profiling and browser performance traces.

## 7. Routes and UI behavior

- `/`: typing test and mode controls.
- `/results`: last completed result; direct visits without a result return to the test with a short explanation.
- `/stats`: local or synced history, PBs, averages, trend, heatmap, and leaderboard panel.
- `/settings`: all appearance, behavior, sound, data, and language controls.
- Escape opens the command palette from any app screen; keyboard focus is trapped and restored correctly.
- During typing, nonessential chrome fades. Mouse movement or finish restores it. Window blur shows the click-to-focus layer without altering engine state.
- Login and import are optional, dismissible flows. No typing route performs an auth redirect.

## 8. Milestones and acceptance gates

### a. Scaffold and visual foundation

- Next.js strict scaffold, lint/type/test scripts, routes, app shell, token system, both themes, ten variants, responsive shell, and command-palette skeleton.
- Match the approved Gate 3 mockup before adding engine behavior.
- Exit: routes render in both themes; keyboard navigation and theme persistence work; tests, typecheck, and lint pass.

### b. Headless engine

- State machine, typed commands, deterministic generator, three original word lists, original quote data, metric functions, and complete Vitest suite.
- Exit: all engine fixtures are deterministic and green with zero React imports under `src/core`.

### c. Live test screen

- Wire time and words modes, per-character states, four caret styles, three-line scroll, timer/counter, live metrics, restart commands, focus warning, hidden input, and typing chrome fade.
- Exit: 120-second and 100-word tests remain responsive; required keyboard behavior passes unit and focused UI tests.

### d. Results and local persistence

- Results metrics, accessible SVG chart, PB detection, next/repeat, IndexedDB LocalStore, local history, and dismissible guest sync strip.
- Exit: reload preserves results and PBs; repeat reproduces the seed; storage and UI checks pass.

### e. Remaining modes and settings

- Quote, zen, custom values, punctuation, numbers, all settings, procedural WebAudio sound packs, behavior modes, and clear-local-data confirmation.
- Exit: all settings persist, reduced motion suppresses decorative effects, and every mode has end-condition tests.

### f. Stats and offline PWA

- Sortable/filterable history, per-mode PBs, averages, last-ten chart, totals, start/completion counts, 12-month heatmap, install manifest, offline app shell, and offline verification.
- Exit: a guest can install, reload offline, run a test, and retain results; Lighthouse targets are measured and documented.

### g. Optional online layer, enabled in scope

- Supabase migrations and RLS, email plus Google/GitHub auth, RemoteStore, local import with dedupe, offline queue and backoff, public daily/all-time leaderboards for 15s/60s, server anti-cheat, and feature flag.
- Anti-cheat checks: authenticated ownership, idempotent result ID, minimum duration, WPM ceiling, plausible character/accuracy/consistency relationships, monotonic timings, and keystroke-interval variance. Rejection is explicit and never deletes the local result.
- Exit: flag-off makes zero network requests; flag-on sync survives offline/online transitions without duplicates; RLS and route tests prove cross-user isolation.
- Finish with functional, security, reliability, performance, accessibility, and Vercel deployment audits. Replay is included only if the core milestones remain stable, as originally marked optional.

Implemented November 29, 2026. The live `Keysmash` Supabase project now has the committed migration, owner-only result/profile RLS, public read-only leaderboard views, and an authenticated database submission function. The app uses a publishable key only: submission ownership and anti-cheat validation remain enforced in Postgres. Replay remains deferred as the original brief marked it optional.

## 9. Gate routine

After each implementation milestone:

1. Run the full Vitest suite.
2. Run strict typecheck.
3. Run ESLint.
4. Run the milestone-specific build, browser, accessibility, storage, or performance check.
5. Provide exactly five summary lines: changed, tests, typecheck/lint, what to check, next milestone. Then wait for `go`.

Gate 3 begins only after this plan is approved. It will produce a static HTML/CSS mockup of test, results, stats, and settings in both themes, using the supplied v3 mockup as the main design rather than merely an inspiration. No production React or engine code will be written at that gate.

## 10. Known risks and controls

- Metric ambiguity: freeze definitions above with hand-computed fixtures before UI integration.
- Key event variability: normalize DOM/IME input in one adapter and keep core commands platform-neutral.
- Per-key performance: isolate subscriptions, memoize words, and validate with long-test traces before results work.
- Offline sync duplication: client UUIDs, unique remote constraints, idempotent submission, and retry metadata.
- Cheating: server validation can reject obvious automation but cannot prove a human typed every accepted score; keep thresholds versioned and auditable.
- Theme accessibility: audit all ten token variants, not only the two defaults.
- Service-worker drift: lock the integration against the installed Next.js version in milestone f and test update behavior before release.
