# KEYSMASH Final Audit

Audit date: November 29, 2026

Production: <https://keysmash-type.vercel.app>

Audited release: `acc61fa` (`fix: sync non-timed results`)

Supabase project: `zppqscauetaasszczdwo`

## Outcome

The release-hardening fixes are committed, pushed to `main`, deployed on Vercel, and applied to the production Supabase database. Local-first typing remains functional with online features disabled. All actionable audit and acceptance items are closed: the automated checks pass, the production app hydrates without console errors, the live database prevents anonymous access to private profile and result data, signed-in 15-second and 60-second leaderboard submissions passed, and an offline result synced exactly once after reconnecting.

Supabase leaked-password screening is the only plan-gated enhancement. Enabling it through the Management API returned `entitlement_required` because the project is not on a supported Pro plan. The production Auth minimum was raised from 6 to 8 characters and verified through the Management API. No billing or plan change was made.

## Findings ledger

| ID | Priority | Original finding | Status | Resolution and evidence |
|---|---|---|---|---|
| 1 | Must fix | Offline queue entries had no account owner. A shared browser could flush account A's queued results while account B was signed in. First-login import also queued every non-synced local result. | Fixed | Queue entries and local results retain `ownerUserId`/`syncOwnerId`. Flushes are filtered to the active account, reassignment is rejected, and import only offers unsynced guest results. Unit coverage verifies account isolation and guest-only import. |
| 2 | Must fix | Leaderboard checks trusted client metrics too readily, allowed future completion timestamps into the daily board, and had no submission rate limit. | Hardened | Migration `20261129073639_harden_online_results.sql` validates keystroke structure, timing order and range, raw/accuracy/WPM relationships, per-second samples, consistency, duration, and future timestamps. It adds a 120-results-per-minute account limit and bounds the daily view to the current day. Client-only anti-cheat can still be forged by a determined custom client; it is abuse resistance, not proof of human input. |
| 3 | Must fix | Pending typing text failed the 3:1 large-text contrast target in several brutal light variants. | Fixed | Dedicated `--typing-pending` tokens exceed 5:1 on the light variants; dark variants retain their existing high-contrast values. |
| 4 | Should fix | Authenticated result pages always claimed "Synced and saved locally," including queued or rejected results. | Fixed | Results distinguish local, queued, synced, and leaderboard-rejected states. The screen listens for sync updates and refreshes the displayed state. A production offline/reconnect test observed `queued` then `synced`. |
| 5 | Should fix | Supabase leaked-password protection was disabled. Historical GitHub OAuth logs also contained `incorrect_client_credentials` failures. | Mitigated / plan-gated | The user corrected GitHub OAuth and confirmed GitHub and Google login work. Enabling HIBP screening through the Management API was rejected with `entitlement_required` because it is a Pro-plan feature. The production Auth minimum is now 8 characters and was re-read from the Management API. HIBP remains off until the project plan supports it. |
| 6 | Should fix | The stats empty-state text measured 2.85:1, and the logo's accessible name did not cleanly match its visible text because the decorative K badge was announced. | Fixed | Empty-state text uses a 72% ink mix, approximately 7.27:1 on the default background. The decorative K badge is hidden from accessibility APIs while the link retains the `KEYSMASH test` name. |
| 7 | Should fix | The repository had unit tests but no committed browser coverage or RLS regression suite. | Fixed | Four Playwright Chromium flows cover security headers, guest completion/persistence, command-palette scrolling, and theme persistence. `supabase/tests/keysmash_rls_test.sql` adds 16 transactional pgTAP assertions for RLS, owner isolation, denied direct writes, public-safe views/RPCs, and the authenticated submission boundary; the suite passes against production and rolls back its fixtures. |
| 8 | Should fix | Production lacked a global CSP, `nosniff`, referrer policy, permissions policy, and frame protection. | Fixed with documented limitation | All routes receive CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `X-Frame-Options`. The static Next.js build uses `unsafe-inline` for scripts/styles; nonce-based CSP would require dynamic rendering and is a future architecture tradeoff. |
| 9 | Should fix | `/api/results` trusted the optional `Content-Length` header, allowing an oversized chunked body to bypass the early size check. | Fixed | Requests are read as a bounded stream and stopped after 1 MB, whether or not `Content-Length` is present. Unit tests cover valid, malformed, and oversized streamed JSON. |
| 10 | Nice to fix | `leaderboard_entries.user_id` lacked an index, and `rls_auto_enable()` retained unnecessary execute grants. | Fixed | The production migration added `leaderboard_entries_user_id_idx` and revoked helper execution from `public`, `anon`, and `authenticated`. The index advisor currently reports it as unused because it is newly added and the production dataset is small. |
| 11 | Nice to fix | `PLAN.md` incorrectly described a Vercel service credential, and README verification details had drifted. | Fixed | Documentation states that no service-role key is used, records Playwright coverage, and reflects the measured audit results. |
| 12 | Must fix | Non-timed results could contain fractional `durationMs`; the production function parses an integer, so words/quote/zen sync returned HTTP 422. | Fixed | `createResultDraft` rounds duration once and derives `startedAt` from the same integer. Regression coverage uses a fractional engine timestamp. A live offline 10-word result synced exactly once after deployment. |

## Verification record

| Check | Result |
|---|---|
| Vitest | 14 files, 62 tests passed |
| Playwright | 4 Chromium flows passed |
| Production RLS / pgTAP | 16 transactional assertions passed |
| TypeScript strict check | Passed |
| ESLint | Passed |
| Next.js production build | Passed |
| Production dependency audit | 0 vulnerabilities |
| Supabase schema lint | No schema errors |
| Supabase migrations | All 6 local and production migrations aligned |
| Supabase database advisors | No errors; intentional RPC warnings, plan-gated HIBP warning, and one newly added unused-index info item reviewed |
| Anonymous `profiles` / `typing_results` reads | HTTP 200 with zero rows |
| Direct leaderboard owner-column read | HTTP 401 |
| Anonymous result submission | HTTP 401 |
| Daily leaderboard future entries | Zero |
| Signed-in 15-second acceptance | Accepted once; visible in daily and all-time boards; profile link opened the correct public profile |
| Signed-in 60-second acceptance | Accepted once; visible in daily and all-time boards; profile link opened the correct public profile |
| Offline queue acceptance | `queued` while offline, `synced` after reconnect, one server row, zero browser queue entries |
| Acceptance fixture cleanup | Zero remaining auth, profile, result, and leaderboard rows for the temporary account |
| Live security headers | CSP, `nosniff`, referrer, permissions, and frame policies present |
| Live browser smoke test | Loader exits, app hydrates, command palette opens, zero console errors |

The database advisor warnings for `get_keysmash_public_profile` and `submit_typing_result` are intentional. The first is the narrow anonymous aggregate used by public profile pages; the pgTAP suite proves raw profile rows remain private. The second is the authenticated validation boundary and rejects anonymous execution. Neither function exposes unrestricted table access.

## Remaining items

No actionable acceptance checks remain.

Plan-gated enhancement: enable **Auth → Security / Attack Protection → Leaked password protection** after upgrading Supabase to a supported plan. The current project rejects this setting as unavailable on its plan.

## Relevant files

- `supabase/migrations/20261129073639_harden_online_results.sql`
- `supabase/tests/keysmash_rls_test.sql`
- `src/data/remote/sync-queue.ts`
- `src/features/results/result-factory.ts`
- `src/app/api/results/route.ts`
- `src/lib/http/read-json.ts`
- `next.config.ts`
- `e2e/guest-flow.spec.ts`
