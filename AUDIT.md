# KEYSMASH Final Audit

Audit date: November 29, 2026  
Production: <https://keysmash-type.vercel.app>  
Audited release: `9ac275c` (`fix: harden sync and leaderboard`)  
Supabase project: `zppqscauetaasszczdwo`

## Outcome

The release-hardening fixes are committed, pushed to `main`, deployed on Vercel, and applied to the production Supabase database. Local-first typing remains functional with online features disabled. The automated application checks pass, the production app hydrates without console errors, and the live database still prevents anonymous access to private profile and result data.

Two items remain manual or intentionally limited:

1. Enable Supabase leaked-password protection if the project plan exposes it.
2. Perform one signed-in 15-second and one 60-second production submission after the hardened anti-cheat migration.

## Findings ledger

| ID | Priority | Original finding | Status | Resolution and evidence |
|---|---|---|---|---|
| 1 | Must fix | Offline queue entries had no account owner. A shared browser could flush account A's queued results while account B was signed in. First-login import also queued every non-synced local result. | Fixed | Queue entries and local results now retain `ownerUserId`/`syncOwnerId`. Flushes are filtered to the active account, reassignment is rejected, and import only offers unsynced guest results. Unit coverage verifies account isolation and guest-only import. |
| 2 | Must fix | Leaderboard checks trusted client metrics too readily, allowed future completion timestamps into the daily board, and had no submission rate limit. | Hardened | Migration `20261129073639_harden_online_results.sql` validates keystroke structure, timing order and range, raw/accuracy/WPM relationships, per-second samples, consistency, duration, and future timestamps. It adds a 120-results-per-minute account limit and bounds the daily view to the current day. Client-only anti-cheat can still be forged by a determined custom client; it is abuse resistance, not proof of human input. |
| 3 | Must fix | Pending typing text failed the 3:1 large-text contrast target in several brutal light variants. | Fixed | Added dedicated `--typing-pending` tokens. Light-theme pending text now exceeds 5:1 against its backgrounds; dark variants retain their existing high-contrast values. |
| 4 | Should fix | Authenticated result pages always claimed "Synced and saved locally," including queued or rejected results. | Fixed | Results now distinguish local, queued, synced, and leaderboard-rejected states. The screen listens for sync updates and refreshes the displayed state. |
| 5 | Should fix | Supabase leaked-password protection was disabled. Historical GitHub OAuth logs also contained `incorrect_client_credentials` failures. | Manual / verified by user | The user corrected the GitHub OAuth configuration and confirmed that GitHub and Google login work. Leaked-password protection must be enabled in Supabase Auth settings if supported by the current plan. The client enforces an eight-character minimum, but that does not replace server-side leaked-password checking. |
| 6 | Should fix | The stats empty-state text measured 2.85:1, and the logo's accessible name did not cleanly match its visible text because the decorative K badge was announced. | Fixed | Empty-state text now uses a 72% ink mix, approximately 7.27:1 on the default background. The decorative K badge is hidden from accessibility APIs while the link retains the `KEYSMASH test` name. |
| 7 | Should fix | The repository had unit tests but no committed browser coverage or RLS regression suite. | Partially fixed | Added four Playwright Chromium flows covering security headers, guest completion/persistence, command-palette scrolling, and theme persistence. RLS was rechecked against production through anonymous REST probes, but a committed pgTAP/RLS integration suite is still optional future work. |
| 8 | Should fix | Production lacked a global CSP, `nosniff`, referrer policy, permissions policy, and frame protection. | Fixed with documented limitation | All routes now receive CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `X-Frame-Options`. The current static Next.js build uses `unsafe-inline` for scripts/styles; a nonce-based strict CSP would require dynamic rendering and is a future hardening option. |
| 9 | Should fix | `/api/results` trusted the optional `Content-Length` header, allowing an oversized chunked body to bypass the early size check. | Fixed | Requests are read as a bounded stream and stopped after 1 MB, whether or not `Content-Length` is present. Unit tests cover valid, malformed, and oversized streamed JSON. |
| 10 | Nice to fix | `leaderboard_entries.user_id` lacked an index, and `rls_auto_enable()` retained unnecessary execute grants. | Fixed | The production migration added `leaderboard_entries_user_id_idx` and revoked function execution from `public`, `anon`, and `authenticated` when the helper exists. |
| 11 | Nice to fix | `PLAN.md` incorrectly described a Vercel service credential, and README verification details had drifted. | Fixed | Documentation now states that no service-role key is used, records Playwright coverage, and reflects the measured audit results. |

## Verification record

| Check | Result |
|---|---|
| Vitest | 14 files, 61 tests passed |
| Playwright | 4 Chromium flows passed |
| TypeScript strict check | Passed |
| ESLint | Passed |
| Next.js production build | Passed |
| Production dependency audit | 0 vulnerabilities |
| Supabase schema lint | No schema errors |
| Supabase migrations | All 6 local and production migrations aligned |
| Anonymous `profiles` / `typing_results` reads | HTTP 200 with zero rows |
| Direct leaderboard owner-column read | HTTP 401 |
| Anonymous result submission | HTTP 401 |
| Daily leaderboard future entries | Zero |
| Live security headers | CSP, `nosniff`, referrer, permissions, and frame policies present |
| Live browser smoke test | Loader exits, app hydrates, command palette opens, zero console errors |

## Remaining acceptance checks

- Submit a signed-in 15-second score and confirm it appears once in the daily/all-time leaderboard and links to the correct profile.
- Submit a signed-in 60-second score and repeat the same check.
- Queue a result while offline, reconnect, and confirm it changes from `queued` to `synced` without duplication.
- In Supabase Dashboard, check **Auth → Security / Attack Protection** and enable leaked-password protection if available on the project plan.

## Relevant files

- `supabase/migrations/20261129073639_harden_online_results.sql`
- `src/data/remote/sync-queue.ts`
- `src/app/api/results/route.ts`
- `src/lib/http/read-json.ts`
- `next.config.ts`
- `e2e/guest-flow.spec.ts`
