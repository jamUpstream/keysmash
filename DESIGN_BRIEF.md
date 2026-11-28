# DESIGN_BRIEF — KEYSMASH (typing test web app)

Status: DRAFT, mockup v1 in review (not locked)

## Identity
- Name: KEYSMASH (working). Tagline: "type fast. look good."
- Platform: web app, desktop first, tablet ok, mobile shows "needs keyboard" notice
- Inspired by Monkeytype flow. Own name, logo, copy, word lists. No Monkeytype assets.

## Decisions log
- Show both themes (neo-brutalism + playful) side by side in v1, user picks or mixes
- Palette base: cream + yellow / pink / blue (+ lime accent)
- Typing area: open page, minimal chrome, words float on bg (Monkeytype-like)
- Screens: test (idle + active), results + chart, stats/profile, settings + command palette
- Auth optional: guest types and saves locally; login syncs + leaderboard submit
- Web stack default: React + Supabase (Next.js vs Node.js asked at PLAN step, not mockup)

## Tokens
Brutal: radius 2px, border 3px #111, hard shadow 6px 6px 0, display Bowlby One, ui Archivo, type Space Mono
Playful: radius 22px, border 2.5px ink-violet, toy shadow 0 6px 0, display+ui Fredoka, type Sono
Colors (cream variant): bg #FFF4D6, yellow #FFD93D, pink #FF5FA2, blue #3B63FF, lime #B6F23D, ink #111
Variants: 5 per theme (swap tokens only)

## Screen inventory
test (idle, active, blurred), results (chart, PB sticker, guest sync strip), stats (PBs, trend, heatmap, history, leaderboard read-only), settings (theme, variant, caret, font, toggles, clear data), command palette, login modal, import-local-results dialog, compare view

## Open questions
- Which theme default?
- Keep block caret for brutal / line caret for playful?
- Any screen missing?

## Changelog
- v1: first full clickable set, both themes, 5 variants each
