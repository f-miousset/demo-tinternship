# Syncing — bringing `app/` and the demo up to date with the real app

`app/` is a copy of a **tag** of the private repository, never of its `main`.
`snapshot.json` records which tag, commit and version it holds. There are two
kinds of tag to sync from, and they are different amounts of work:

| Tag | What changed | Work here |
| --- | --- | --- |
| `vN` (`v1`, `v2`, …) — a **feature release** | everything labelled `vN:` since the last one: screens, endpoints, response fields, agent runs | the full procedure below: the mock follows the app |
| `vN.0.M` (`v2.0.1`, …) — a **patch release**, cut from the private repo's `demo` branch | only commits labelled `security:` or `migration:`, and Renovate's `[SECURITY]` bumps; nothing a visitor can see | sync, run the gate, commit |

`app/` held `v1` from 2026-10-07 and `v2` from 2026-12-20. Why patch releases
exist (2026-12-20): v2 took ten weeks, and two security fixes that reached the
real app within days — a certifi CA update and Renovate's pypdf fix — waited
for it here. The private repo now forwards those to a `demo` branch between
releases and holds feature work back; how it decides is its
`documentation/development.md` → *The demo branch*.

## A patch release

1. In the private checkout, `make demo-backport` tags `vN.0.M` on `demo` (it
   pushes nothing).
2. `make sync SOURCE=<path-to-private-checkout> REF=vN.0.M`.
3. `make verify`, `make app-test`, `make smoke`. This gate is the only test the
   `demo` branch gets — the private repo's CI runs on its `main` only. If it
   fails, fix it on `demo` there and cut the next patch tag; never edit `app/`.
4. Commit (`sync: vN.0.M — …`) and push, then push `demo` and the tag from the
   private checkout.

A patch release changes no endpoint by construction, so the mock should need
nothing; if `make typecheck` or `make test` disagrees, a feature crossed with
the fix, and the commit belongs back on the private repo's feature line.

## A feature release

1. **Read what changed.** In the private checkout:
   `git log --oneline v(N-1)..main` and the `## vN` section of `CHANGELOG.md`.
   Note every new or changed endpoint, response field, screen, and agent run.
2. **Make sure the source is publishable.** The privacy check below will
   refuse names, e-mails and infrastructure; fix those *in the private repo*
   (fixtures use the fictional Alex Martin), so the snapshot stays a plain copy.
3. **Tag it there**: `git tag -a vN -m "…"` on the commit to publish — don't
   push the tag until step 7 is green, so a fix can still move it.
4. **Sync**: `make sync SOURCE=<path-to-private-checkout> REF=vN`. This
   replaces `app/`, writes `snapshot.json`, rebuilds the seed and runs the
   privacy check.
5. **Fix the mock until it is green**:
   - `make typecheck` — the mock is typed against `app/frontend/src/lib/types.ts`;
     a changed contract fails here first.
   - `make test` — the contract test fails on any `/api` path without a route,
     and on any auto-filled box whose placeholder changed.
   - New agent run? Add its canned answer (`seed/world.py`,
     `scripts/build_seed.py`), its route, and its row in
     [canned-ai.md](canned-ai.md).
   - New response field? It usually arrives for free through the seed (it is
     the backend's serialisation); fields the mock computes live in
     `mock/serialise.ts`.
   - New Settings knob kind? `PUT /api/settings/config` in `mock/routes.ts`
     coerces by `kind`, as `runtime_config._coerce` does.
6. **Click through it** at 375 px, light and dark: deck, a search, a paste,
   Generate, Tracker, an application, Account, Traces, Settings.
7. `make verify`, `make app-test`, `make smoke`, then commit (`sync: vN — …`)
   and push.
8. **In the private repo**, move `demo` to the new tag, open the next line
   (version `N+1.0.0`, a `## vN+1 — unreleased` section, commit prefix
   `vN+1:`) and push `main`, `demo` and the tag — its `development.md` →
   *Releasing a feature line* is the checklist.

### What v2 needed (2026-12-20)

Two contract changes, both in `mock/serialise.ts` / `mock/routes.ts`: the
*Follow-up reminders* switch (a `toggle` knob — the first non-number, non-model
one — that empties `GET /api/applications/follow-ups`, adds `enabled` to it and
`reminders` to an application's `silence`), and the `offer_declined` status,
which needed nothing (it is not a waiting status). Everything else in v2 was
the frontend, which the demo runs unmodified.

## What is never copied

The private repo's `documentation/`, `CLAUDE.md`, `AGENTS.md`, `README.md`,
`CHANGELOG.md`, `.github/`, `archive/` and `data/` — they describe the
author's own infrastructure, or are the author's data. The include list is
`PATHS` in `scripts/sync-from-tinternship.sh` (the private repo's
`scripts/demo-backport.sh` keeps the same list as `PUBLISHED`, and the two must
agree); `git archive` means only committed files can come across.
