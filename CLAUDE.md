# Tinternship — a public demo without AI, and the real app's code

Tinternship is a team of AI agents that finds internships and fills in the candidate's own CV and cover letter for each one.
**The demo is the real app's frontend over a mock API in the browser.** It calls no model, every agent answer is written in advance, and a visitor's data stays in their browser.
`app/` holds the real app's code, copied from a tag of the private repository and cleaned, to audit or to host. `snapshot.json` says which tag.

## Documentation is part of every task

**Before you finish a task that changed a file, update the documentation in the same task.** Read again the topics that your change touches, and make them describe the system as it is now.
Correct the comments in the code too. If something surprised you, add it to [gotchas.md](documentation/gotchas.md) with its cause and the date.
A document that describes the old behaviour is worse than none, because the next reader trusts it.

## Which file to open

| file | open it when you are… |
| --- | --- |
| [README.md](README.md) | explaining the project to someone else — the outside view |
| [architecture.md](documentation/architecture.md) | new here: the four parts, how the mock replaces the backend, why |
| [mock-api.md](documentation/mock-api.md) | touching `demo/src/mock/`: routes, state, serialisers, ids |
| [canned-ai.md](documentation/canned-ai.md) | changing what an agent run returns, the auto-fill, or the demo notice |
| [seed-data.md](documentation/seed-data.md) | editing `seed/world.py` or `scripts/build_seed.py`; dates; determinism |
| [syncing.md](documentation/syncing.md) | bringing `app/` and the demo up to date with the private repo — a feature release or a security patch |
| [self-hosting.md](documentation/self-hosting.md) | `selfhost/`, the GitHub Pages guide in `docs/` |
| [deployment.md](documentation/deployment.md) | the image, nginx, the CSP, the public route |
| [verification.md](documentation/verification.md) | the gate, CI, the privacy check, Renovate |
| [mobile-and-pwa.md](documentation/mobile-and-pwa.md) | the Demo pill, the toast, anything at 375 px |
| [gotchas.md](documentation/gotchas.md) | **before changing anything clever** — every trap already fallen into |
| [AUDIT.md](documentation/AUDIT.md) | **before touching the front end** — open web-quality findings (Modern Web Guidance), and what was fixed or dismissed |

## Rules that must not be broken

1. **No model, no backend, no network.** The demo answers `/api` inside the
   page; nginx has no write path and the CSP pins `connect-src 'self'`. A new
   agent run gets a canned answer, never a call. → [canned-ai.md](documentation/canned-ai.md)
2. **Nothing identifying or private, ever.** This repository is public.
   `make public` fails on a hashed denylist, infrastructure words, foreign
   hosts on the owner's domain, non-example e-mails and non-noreply commit
   identities. Commit as the GitHub noreply address. Never remove a hash to
   make a build pass — fix the source, in the private repo.
   → [verification.md](documentation/verification.md)
3. **`app/` is a copy, never edited here.** It changes only through
   `make sync` from a tag of the private repo, and Renovate ignores it.
   → [syncing.md](documentation/syncing.md)
4. **`demo/static/` is generated.** Edit `seed/world.py` or the builder, run
   `make seed`, commit the output; CI's `make seed-check` rebuilds and compares.
5. **The app's frontend stays unmodified.** The demo hooks in through `fetch`
   and its own React root; anything that would need an app change is wrong here.
6. **Mobile first, both themes.** Check 375 px, light and dark.
7. **Lint is a gate**: `make verify` passes before anything is committed.

## How work lands

1. Update the documentation (above).
2. `make verify`; `make app-test` after a sync; `make smoke` if the Dockerfile,
   nginx config or build changed.
3. Commit in this repo's style (`area: what changed, and why`) and push to `main`.
4. The deployment rebuilds the image from `main`; where and how is documented
   with the infrastructure that serves it, not here.
