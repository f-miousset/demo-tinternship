# Gotchas

## The seed

### `seed-check` fails and nobody changed the seed

**Shows as:** a difference of small integers only.
**Cause:** the builder reads ages from the real API, which measures them against today's date.
**Fix (2026-10-10):** `scripts/build_seed.py` sets both clocks of the backend to `EPOCH`.
**Do not undo.** A new read of the clock in `app/` brings this back: set that clock too.

### The progress lines of a run are in alphabetical order

**Cause:** the seed is written with sorted keys, so that two builds are identical, and that reorders an object.
**Fix (2026-10-08):** what has an order is a list of `[stage, message]` pairs.

### The browser downloads the seed several times

**Cause:** the first render sends several requests at once, before the first download ends.
**Fix (2026-10-08):** `store.ts` keeps the *promise*, not the result.

### `/demo-data/seed.json` is a 404 in the dev server

**Cause:** `make seed` deletes `demo/static/` and writes it again.
**Fix:** reload the page when it has finished.

## The build and the page

### The app has no style, and the build gives no error

**Cause:** Tailwind reads only the files under Vite's root. With `demo/` as the root, it did not see `app/frontend/src`.
**Fix (2026-10-08):** the root is the root of the repository, and `ci/check-dist.sh` looks for three classes that only the app uses.

### The demo cannot be installed, and has no service worker

**Cause:** the app registers its worker on the `load` event. A dynamic `import()` of the app runs after that event.
**Fix (2026-10-08):** `main.demo.tsx` has only static imports, and `mock/boot.ts` comes first.
**Do not undo.** No test sees this: look at `navigator.serviceWorker` on the live site after any change to the entry.

### The toast covers the field that it describes

**Cause:** every sheet with a field that fills by itself rises from the bottom.
**Fix (2026-10-08):** the toast is at the top.

## The checks

### `CSSProperties` is not assignable, in `app/`, after `make app-test`

**Cause:** `app-test` installs in `app/frontend`, and the root still has an older `@types/react`, so there are two versions in one program.
**Fix:** `npm ci` at the root each time `git pull` changes `package-lock.json`. CI installs from nothing, so it never sees this.

### `… | grep -q` fails although the text is there, or shellcheck reports SC2337

**Cause:** with `pipefail`, `grep -q` stops at the first match, and the command before it then fails on a long text.
**Fix (2026-12-10):** give the text to `grep` with `<<<` or `< <(…)`. CI and a local machine can have different versions of shellcheck, so do not trust a green CI for this rule.

### The privacy check fails after a sync

**Cause:** it finds what a manual search does not: a docstring, a test, a comment.
**Fix:** correct the private repository, move the tag, and sync again. Never remove a hash from the list.
