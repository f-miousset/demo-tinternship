# Audit — open web-quality findings

What is wrong in the front end and not fixed yet, with what was dismissed, so that nobody examines it again.
A finding under `app/` is fixed in the private repository, and arrives here with the next sync.

**Last scan: 2026-12-23**, with `npx -y modern-web-guidance@latest legacy-scan demo docs --json`. The whole repository was scanned on 2026-12-10.
The scan covers about 20% of the guidance, and nobody has reviewed the rest by hand.

## Open

### A-007 · Copy then sort, in the mock

- **Where:** `[...x].sort(…)` in `demo/src/mock/routes.ts` (three times) and `demo/src/mock/serialise.ts` (once).
- **Fix:** `toSorted()`. Style only, no effect for the visitor.

## Dismissed

- **`dark-mode-toggle`, the `<meta name="color-scheme">` half** (`app/frontend/public/theme-boot.js`): the CSS sets `color-scheme` from the same attribute as the theme, which does the same and wins over the `<meta>`. Decided for all the owner's projects on 2026-12-10.

## Closed

- **A-001**: textareas measured their own height in JavaScript. They use `field-sizing: content`, with the measure as a fallback. Arrived with `v2`.
- **A-002, A-003**: Enter sent the message while an input method was composing. Fixed on 2026-12-10.
- **A-004**: copy then sort in `TrackerPage.tsx`. Fixed on 2026-12-10.
- **A-005**: no blur outside Safari, because the minifier kept only `-webkit-backdrop-filter`. Arrived with `v2`, and checked in the served CSS on 2026-12-23. The app's own build tests it, in `app/frontend/scripts/check-built-css.mjs`. **The demo's build does not run that test.**
- **A-006**: `System` did not show which theme it gives. Fixed on 2026-12-14.
