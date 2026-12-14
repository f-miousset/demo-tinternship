# Audit — open web-quality findings

What is known to be wrong in this project's front end and not fixed yet, with what was fixed and dismissed so the next audit does not re-litigate it. The rules and the entry format come from the owner's cross-project web-quality standard; findings that caused a real incident also go in `gotchas.md`.

**Last audit: 2026-12-10** — `npx -y modern-web-guidance@latest legacy-scan . --json` (CLI 1.0.4) over the whole repo: 69 files, 6 raw findings, each checked against its rule's `keepWhen` / `dropWhen`. ⚠ **The scan covers only ~20 % of the guidance corpus** (the guides with deterministic legacy rules): a clean scan is not a clean front end, and **no manual review against the other ~80 % has been done yet** — that is the next audit's job, feature by feature, with `search` / `retrieve`.

## Open

### A-005 · The glass has no blur outside Safari: the minifier keeps only `-webkit-backdrop-filter`
- **Found:** 2026-12-14, by the running-container sweep in
  the Liquid Glass recipe's *Prefix Trap* section, after
  eight other projects were fixed for the same bug that day
- **Where:** `app/frontend/src/index.css`: `-webkit-backdrop-filter` at lines 298, 330, 378, 413 and 427; `-webkit-mask-image` at 349; `-webkit-text-size-adjust` at 148; `-webkit-appearance` at 553. In the CSS that `demo-tinternship-app` serves, 5 rules keep
  `-webkit-backdrop-filter` with no unprefixed twin, including `.glass` and `.glass-heavy`.
- **Guide:** `css`; the rule itself is the recipe's *Prefix Trap* section
- **What is wrong:** the source writes `backdrop-filter` and
  `-webkit-backdrop-filter` side by side. Lightning CSS, Vite 8's CSS minifier,
  merges such a pair into the last-written declaration, which here is the
  prefixed one. Chromium and Firefox ignore that form, so every glass pane
  computes `backdrop-filter: none` there: a flat tint instead of glass. Safari,
  the phone, looks right, which is why nobody saw it. The `text-size-adjust` and
  `appearance` pairs, where present, collapse the same way (Chrome on Android
  reads only the unprefixed `text-size-adjust`).
- **Why not fixed now:** found at the end of a sweep that was scoped to other
  projects. The owner chose on 2026-12-14 to record it rather than fix it then.
- **Fix:** delete the `-webkit-backdrop-filter`, `-webkit-mask-image`,
  `-webkit-text-size-adjust` and `-webkit-appearance` declaration lines listed
  above, keeping every unprefixed twin. `-webkit-backdrop-filter` stays only
  inside the `@supports not (…)` query. Copy `scripts/check-built-css.mjs` from
  the gi-utc project into app/frontend/, set its `MUST_BLUR` to `.glass` and `.glass-heavy`, and change `build`
  to `tsc -b && vite build && node scripts/check-built-css.mjs`. Then lint clean, check at
  375 px in Light and Dark that the glass computes a `blur(…)`, add a dated
  `gotchas.md` entry, commit, push, and redeploy with `up -d --build`. The copy
  steps and pitfalls are in the recipe section above.
- **Severity:** visual · medium

### A-001 · Textareas auto-grow in JavaScript, not with `field-sizing: content`
- **Found:** 2026-12-10, whole-repo audit
- **Where:** `app/frontend/src/components/account/PromptPanel.tsx:77`, `app/frontend/src/routes/ApplicationPage.tsx:990`
- **Guide:** `form-fields-automatically-fit-contents`
- **What is wrong:** the auto-grow measures `scrollHeight` and writes `style.height` on every input — a forced layout per keystroke, and code the platform now does natively.
- **Why not fixed now:** it changes how every growing textarea behaves on a phone, and `field-sizing` is only Baseline since 2026-06 (Safari 26.2, Firefox 152): it needs a test at 375 px in both themes on a real iPhone, which this audit could not do.
- **Fix:** `field-sizing: content; height: auto; width: 100%; min-block-size: …; max-block-size: …lh` on the textarea; keep the JS only behind `if (!CSS.supports('field-sizing', 'content'))` (or drop it and accept fixed height on older browsers, the guide's recommended fallback).
- **Severity:** perf / UX · low

## Dismissed

- `app/frontend/public/theme-boot.js:39` [`dark-mode-toggle`] — the boot script stamps `data-theme` / `.dark` and does not update `<meta name="color-scheme">`. **Dismissed by design:** the guide's goal — native controls following the override — is met by the CSS `color-scheme` declared once per theme block keyed on that same attribute, which is what the owner's cross-project design standard (theme section) makes the single authority (and the CSS wins over the `<meta>` anyway, as the guide itself notes). Decided once for all projects in that section on 2026-12-10.

## Closed

- **A-002** · `app/frontend/src/components/account/InterviewSection.tsx:236` [`ime-safe-enter-submit`] — Enter handler now returns early while an IME is composing (`nativeEvent.isComposing || keyCode === 229`, the guide's Safari-safe form) — fixed 2026-12-10 in the audit commit.
- **A-003** · `app/frontend/src/components/jobs/SearchChat.tsx:260` [`ime-safe-enter-submit`] — Enter handler now returns early while an IME is composing (`nativeEvent.isComposing || keyCode === 229`, the guide's Safari-safe form) — fixed 2026-12-10 in the audit commit.
- **A-004** · `app/frontend/src/routes/TrackerPage.tsx:38` [`js/copying-array-methods`] — copy-then-sort/reverse → `toSorted()` / `toReversed()` — fixed 2026-12-10 in the audit commit.
- **A-006** · `System` did not show what it resolves to [`dark-mode-toggle` → *Three-state toggles*; recipe § 4.1b] — on a light device System and Light looked identical. Now the public guide page `docs/`: `Auto` gets a CSS sun/moon badge from `html[data-theme]`, and `theme.js` now sets `aria-pressed` on the three buttons and `aria-label="Auto, currently light|dark"`. The app itself inherits tinternship's change on its next `make sync`. Fixed 2026-12-14; `make verify` passes.
