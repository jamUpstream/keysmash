# Design System

## Source of Truth

The user's `DESIGN_BRIEF.md` and `KEYSMASH mockup v3.html` are the original visual source of truth. Product requirements and the user's later decisions take precedence when a conflict exists. Preserve the mockup's composition, KEYSMASH mark, tactile controls, theme vocabulary, and screen hierarchy; accessibility or performance corrections should retain that identity.

## Direction

KEYSMASH is a desktop-first typing tool used in focused practice, usually at a physical keyboard in ordinary room light. The default is the high-energy cream neo-brutalist theme. The playful theme is an equal, live-switchable expression of the same interface.

## Themes

### Neo-brutalism (default)

- Cream background with a subtle dot field.
- `3px` dark borders, `2px` corners, and hard `6px 6px 0` shadows.
- Saturated yellow, pink, blue, and lime roles.
- Physical press states collapse the shadow and translate the control.
- Block caret by default; labels and headings may use controlled rotation.

### Playful

- Warm light background with soft radial color fields and doodle accents.
- `20px` to `28px` rounded surfaces, outlined controls, and toy-like bottom shadows.
- Softer versions of the same semantic yellow, pink, blue, and green roles.
- Line caret by default; feedback motion is small, quick, and disabled under reduced motion.

## Color Variants

Token-only variants from the supplied mockup are retained:

- Neo-brutalism: Cream, Mint, Grape, Concrete, Night.
- Playful: Sunny, Bubblegum, Sky, Matcha, Dusk.

Every variant must be contrast-audited for normal typing text, error states, focus indicators, and chart lines before release.

## Typography

- Brutal display: Bowlby One; UI: Archivo; typing: Space Mono.
- Playful display and UI: Fredoka; typing: Sono.
- Optional typing faces: Space Mono, JetBrains Mono, and IBM Plex Mono.
- Fonts are bundled through Next.js font optimization so the installed PWA does not depend on Google Fonts at runtime.

## Layout

- Desktop-first, centered working width near `1180px` with a persistent top navigation and compact footer.
- Test text remains an open field, not a nested card; three visible lines are the default.
- Results use a dominant WPM column and a larger chart region.
- Stats use predictable grids and a real data table; settings use grouped rows rather than nested cards.
- Tablet layouts collapse cleanly. Mobile keeps the hidden-input typing path and displays a physical-keyboard notice.

## Components and States

- Controls: default, hover, focus-visible, active, selected, disabled, loading, and error.
- Typed characters: correct, wrong, extra, missed, and current caret, with non-color-only cues where needed.
- System feedback: focus-lost overlay, small guest sync strip, toast, confirmation dialog, command palette, PB sticker, and reduced-motion-safe celebration.
- No decorative animation during active typing. Chrome fading, caret motion, character feedback, chart drawing, and celebration must use transforms or opacity only.

## Screens

The four Gate 3 screens are test, results, stats, and settings, each shown in both themes. Command palette, login, local-import, focus-lost, and clear-data states are supporting overlays. The mockup's compare view remains a design-review aid, not a required production route.
