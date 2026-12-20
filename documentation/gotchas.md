# Gotchas — every trap already fallen into

Newest first. Each entry: what happened, how it showed, what fixed it.

### shellcheck 0.12 made `cmd | grep -q` a lint failure (SC2337) — 2026-12-10
The laptop's Homebrew shellcheck went **0.11.0 → 0.12.0** on 2026-12-04 (a
nightly Homebrew upgrade), and 0.12 adds **SC2337**: under `set -o pipefail`, a
`cmd | grep -q` can report the *writer's* SIGPIPE (141) when grep exits on its
first match — a pass read as a fail, intermittently, depending on the pipe
buffer. `make verify` went red on an untouched `main`; CI stayed green, because
the runner image's shellcheck is still **0.9.0**, which has no such rule.

**Fixed, not suppressed** (2026-12-10): `ci/smoke.sh` (10 lines). grep now reads its input from
a here-string (`grep -q … <<<"$var"`) or a process substitution
(`grep -q … < <(curl -sf …)`), so there is no pipeline whose status could lie.
Clean on both 0.12.0 and the runner's 0.9.0. Neither version is pinned: code
must lint clean on both, and a rule a laptop upgrade adds is fixed the same day.
The seed check below (2026-10-08) had already been rewritten this way after it fired for real; the other ten lines were the same bug waiting for a larger body.

### The demo shipped without a service worker — 2026-10-08
Found on the live origin, not by any check: `navigator.serviceWorker` had no
registration, so the demo could not be installed as an app. `main.demo.tsx`
imported the app with a dynamic `import()` (to run it after `installMock()`),
which evaluates after the window's `load` event — and the app registers its
worker *on* `load` (`app/frontend/src/lib/pwa.ts`), so the listener was added
too late to ever fire. The mock is now installed by `mock/boot.ts` as a side
effect of being imported first, and the app is a plain static import after
it: ES modules evaluate in import order, so the order holds and the app runs
during the load, as in production. **Check the worker on the live origin after
any change to the entry.**

### The privacy check found what the hand sweep missed — 2026-10-08
The first public snapshot passed a manual search for the author's name and
e-mail, then `ci/check-privacy.py` flagged the author's school in a docstring
and two test fixtures, a private sibling project's name in four design
comments, and a non-example e-mail in a test. Fixed in the private repo on a
branch cut from tag `v1` (so the snapshot stays version 1.0.0), the tag moved
to it, the branch merged into `main`. **Run `make public` before the first
push of anything** — and fix the source, not the denylist.

### `curl | grep -q` fails under `pipefail` on a large body — 2026-10-08
The smoke reported "the seed is not served" while nginx served it fine:
`grep -q` exits at its first match, `curl` dies of SIGPIPE writing the rest
of 650 kB, and `set -o pipefail` fails the pipeline. Read the body into a
variable first, then search it (`ci/smoke.sh`).

### The auto-fill toast covered the field it filled — 2026-10-08
Placed above the tab bar, it sat exactly over the paste sheet's input. Moved
to the top of the screen; every relevant sheet rises from the bottom.

### A run's progress lines came out in alphabetical order — 2026-10-08
The seed is written with sorted keys (for determinism), so the Investigator's
stage table — an object — arrived Matcher first. Stage tables are now lists
of `[stage, message]` pairs.

### The seed was downloaded four times per page load — 2026-10-08
The app's first render fires several queries at once; caching the parsed seed
only after it arrived started one download per query. `store.ts` caches the
*promise*.

### Vite's root at `demo/` built an unstyled app — 2026-10-08
17 kB of CSS instead of 73 kB, no error: Tailwind v4 only scans files under
the Vite root, and every class the UI uses lives in `app/frontend/src`. The
root is the repository root now, and `ci/check-dist.sh` asserts three classes
that exist only in the app's components.

### The seed changed every day, and `seed-check` went red on its own — 2026-10-10
"Two runs produce identical bytes" held only within one day. The builder
serialises through the real API, which measures `posted_days_ago`
(`recency.today()`) and a silence's `days` (`follow_up.utcnow()`) against the
wall clock — so three days after the last `make seed`, every PR (two Renovate
bumps that touched neither) failed `seed-check` with 42 changed numbers.
`scripts/build_seed.py` now pins both clocks to `EPOCH`, the instant
`store.ts::shiftDates` measures from, so a posting's age agrees with its
`posted_at` text. Any new wall-clock read in `app/` will reopen this — the
symptom is a `seed-check` diff of small integers only.

### A 404 for the seed in the dev console
`make seed` deletes and rewrites `demo/static/`; a dev server that reloads in
that window gets a 404 for `/demo-data/seed.json`. Harmless — reload after the
builder finishes.

### `CSSProperties` is not assignable, in `app/`, after `make app-test` — 2026-12-20
During the v2 sync `make verify` passed, `make app-test` passed, and the next
`make verify` failed `tsc` in `app/frontend/src/components/ui.tsx`. Nothing had
changed but `node_modules`: `app-test` runs `npm ci` in `app/frontend`, which
installed `@types/react` 19.3.4, while this checkout's own `node_modules` was
still on 19.3.0 from before Renovate's bump — two copies of React's types in
one program. `npm ci` at the root fixed it. CI never sees it (fresh installs);
locally, **`npm ci` here whenever `git pull` moved `package-lock.json`**.
