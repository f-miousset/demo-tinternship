#!/usr/bin/env bash
#
# Cut a patch release of the public demo: forward the security fixes and
# migrations on `main` to the `demo` branch, holding back every feature commit.
#
#   scripts/demo-backport.sh --dry-run   # classify main's new commits, change nothing
#   scripts/demo-backport.sh             # cherry-pick, bump the patch version, tag
#
# `demo` is the branch the public demo publishes (f-miousset/demo-tinternship
# syncs its app/ from a tag on it). It starts at the last feature release (tag
# vN) and from then on receives ONLY what a commit subject says is safe to ship
# without the feature line:
#
#   security: …           forwarded — a fix the demo must not wait a release for
#   migration: …          forwarded — schema only, harmless to code that ignores it
#   …[SECURITY]…          forwarded — Renovate's vulnerability PRs, squash-merged
#   vN: …                 HELD — the feature line, published at the next vN tag
#   anything else         not forwarded — routine bumps, CI, docs: wait for vN
#
# Forwarding is opt-in on purpose: a commit nobody labelled is a commit nobody
# decided was safe without the features around it. `vN:` wins over [SECURITY].
#
# Work happens in a worktree under .git/, so the main checkout is never touched.
# A conflict in a file the demo does not publish (docs, CHANGELOG, CI) is
# resolved by keeping the demo branch's copy; a conflict in published code
# stops the script with the worktree left in place — resolve it there,
# `git cherry-pick --continue`, and run this again: commits already carrying a
# `(cherry picked from commit …)` line for a main commit are skipped.
#
# Nothing here pushes. The procedure that follows — sync the demo from the new
# tag, run its gate, then push the branch and tag — is
# documentation/development.md#the-demo-branch--security-fixes-and-migrations-between-releases
set -euo pipefail
cd "$(dirname "$0")/.."

DRY_RUN=false
[[ ${1:-} == --dry-run ]] && DRY_RUN=true

SOURCE=main
BRANCH=demo
# Must match PATHS in demo-tinternship's scripts/sync-from-tinternship.sh: what
# reaches the public app/. A conflict outside these is resolved without asking.
PUBLISHED=(backend frontend deploy scripts Makefile .env.example .dockerignore .gitignore)

git rev-parse --verify --quiet "$BRANCH^{commit}" >/dev/null || { echo "no $BRANCH branch — create it at the last vN tag: git branch $BRANCH vN" >&2; exit 1; }

already=$(git log "$BRANCH" --format=%B | sed -n 's/^(cherry picked from commit \([0-9a-f]\{40\}\))$/\1/p')

forward=() held=0 skipped=()
while read -r sha; do
  [[ -z $sha ]] && continue
  subject=$(git log -1 --format=%s "$sha")
  if [[ $subject =~ ^v[0-9]+: ]]; then
    held=$((held + 1))
  elif [[ $subject =~ ^(security|migration): || $subject == *"[SECURITY]"* ]]; then
    grep -qx "$sha" <<<"$already" || forward+=("$sha")
  else
    skipped+=("$sha")
  fi
done < <(git rev-list --reverse --no-merges "$BRANCH..$SOURCE")

echo "$SOURCE since $BRANCH: ${#forward[@]} to forward, $held held (vN:), ${#skipped[@]} not forwarded"
for sha in ${forward[@]+"${forward[@]}"}; do echo "  forward  $(git log -1 --format='%h %s' "$sha")"; done
for sha in ${skipped[@]+"${skipped[@]}"}; do echo "  skip     $(git log -1 --format='%h %s' "$sha" | cut -c1-100)"; done

$DRY_RUN && exit 0
[[ ${#forward[@]} -eq 0 ]] && { echo "nothing to release"; exit 0; }

wt="$(git rev-parse --git-common-dir)/demo-backport"
if [[ -d $wt ]]; then
  [[ -z $(git -C "$wt" status --porcelain) ]] || { echo "unfinished work in $wt — finish the cherry-pick there (or git worktree remove --force it) and run this again" >&2; exit 1; }
else
  git worktree add --quiet "$wt" "$BRANCH"
fi

is_published() {
  local p=$1 top
  for top in "${PUBLISHED[@]}"; do [[ $p == "$top" || $p == "$top"/* ]] && return 0; done
  return 1
}

# A lockfile always conflicts on an older branch — the two have drifted apart by
# every routine bump `demo` did not take — and a security bump is often nothing
# but a lockfile change (Renovate's pypdf fix, PR #63, touched only uv.lock).
# Merging lockfile text is meaningless anyway, so: keep the demo's lock and ask
# the package manager to move exactly the packages the commit moved, to the
# versions it moved them to. npm cannot pin a transitive dependency to a version
# without promoting it to a direct one, so it gets `npm update` — the newest
# release the ranges allow, which is never older than the fix.
relock() {
  local sha=$1 path=$2 pkgs
  pkgs=$(git show "$sha" -- "$path" | python3 -c '
import re, sys
name = None
for line in sys.stdin:
    body = line[1:] if line[:1] in " +-" else line
    m = re.match(r"\s*name = \"([^\"]+)\"", body) or re.match(r"\s*\"(?:.*/)?node_modules/((?:@[^/]+/)?[^/\"]+)\": \{", body)
    if m:
        name = m.group(1)
        continue
    v = re.match(r"\+\s*(?:version = \"|\"version\": \")([^\"]+)\"", line)
    if v and name:
        print(f"{name}=={v.group(1)}")
        name = None
' | sort -u)
  [[ -n $pkgs ]] || { echo "conflict in $path and no package versions found in $sha — resolve it in $wt" >&2; exit 1; }
  git -C "$wt" checkout --ours -- "$path"
  local args=() p
  if [[ $path == backend/uv.lock ]]; then
    while read -r p; do args+=(--upgrade-package "$p"); done <<<"$pkgs"
    (cd "$wt/backend" && uv lock --quiet "${args[@]}")
  else
    while read -r p; do args+=("${p%%==*}"); done <<<"$pkgs"
    (cd "$wt/frontend" && npm update --package-lock-only --ignore-scripts --no-audit --no-fund "${args[@]}" >/dev/null)
  fi
  git -C "$wt" add -- "$path"
  echo "  relocked $path: $(tr '\n' ' ' <<<"$pkgs")"
}

for sha in ${forward[@]+"${forward[@]}"}; do
  if ! git -C "$wt" cherry-pick -x "$sha" >/dev/null 2>&1; then
    while read -r path; do
      [[ -z $path ]] && continue
      if [[ $path == backend/uv.lock || $path == frontend/package-lock.json ]]; then
        relock "$sha" "$path"
        continue
      fi
      if is_published "$path"; then
        echo "conflict in published code: $path ($(git log -1 --format='%h %s' "$sha"))" >&2
        echo "resolve it in $wt, git cherry-pick --continue, then run this script again" >&2
        exit 1
      fi
      git -C "$wt" checkout --ours -- "$path" 2>/dev/null || git -C "$wt" rm --quiet -- "$path"
      git -C "$wt" add -- "$path" 2>/dev/null || true
    done < <(git -C "$wt" diff --name-only --diff-filter=U)
    # Keeping the demo's copy can leave nothing to commit (a docs-only change).
    if git -C "$wt" diff --cached --quiet; then
      git -C "$wt" cherry-pick --skip
    else
      GIT_EDITOR=true git -C "$wt" cherry-pick --continue >/dev/null
    fi
  fi
done

current=$(sed -n 's/^version = "\(.*\)"$/\1/p' "$wt/backend/pyproject.toml" | head -1)
IFS=. read -r major minor patch <<<"$current"
next="$major.$minor.$((patch + 1))"
scripts/set-version.sh "$next" "$wt" >/dev/null

{
  echo "demo: $next — ${#forward[@]} security fix(es) and migration(s) from main"
  echo
  echo "Forwarded by scripts/demo-backport.sh; every feature commit (vN:) stays on main."
  echo
  for sha in ${forward[@]+"${forward[@]}"}; do echo "- $(git log -1 --format='%h %s' "$sha")"; done
} | git -C "$wt" commit --quiet -a -F -
git -C "$wt" tag -a "v$next" -m "demo patch release $next"
git worktree remove "$wt"

echo
echo "tagged v$next on $BRANCH. Next, in demo-tinternship:"
echo "  make sync SOURCE=$PWD REF=v$next && make verify app-test smoke"
echo "and only when that is green, here:"
echo "  git push origin $BRANCH v$next"
echo "then record it under '## v$next' in CHANGELOG.md on $SOURCE."
