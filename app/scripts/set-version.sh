#!/usr/bin/env bash
#
# Set the app's version everywhere it is written down:
#
#   scripts/set-version.sh 3.0.0 [checkout]   # checkout defaults to this one
#
# Five places, and a version that disagrees with itself is how a snapshot ends up
# saying the wrong thing about what it is: frontend/package.json and the two
# self-entries of its package-lock.json, backend/pyproject.toml and its uv.lock
# self-entry, and tinternship_backend.__version__ (FastAPI's `version=` reads
# that). Called by hand when a new feature line opens and by
# scripts/demo-backport.sh for each patch release of the demo branch.
# → documentation/development.md#versioning--a-feature-line-per-release-and-the-demo-branch
set -euo pipefail
cd "${2:-$(dirname "$0")/..}"

VERSION=${1:?usage: $0 X.Y.Z [checkout]}
[[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "not X.Y.Z: $VERSION" >&2; exit 1; }

python3 - "$VERSION" <<'PY'
import json, re, sys
from pathlib import Path

v = sys.argv[1]

def sub(path, pattern, repl, count):
    p = Path(path)
    text, n = re.subn(pattern, repl, p.read_text(), count=count, flags=re.M)
    if n != count:
        sys.exit(f"{path}: expected {count} version line(s), found {n}")
    p.write_text(text)

pkg = Path("frontend/package.json")
data = json.loads(pkg.read_text())
data["version"] = v
pkg.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")

lock = Path("frontend/package-lock.json")
data = json.loads(lock.read_text())
data["version"] = v
data["packages"][""]["version"] = v
lock.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")

sub("backend/pyproject.toml", r'^version = "[^"]+"', f'version = "{v}"', 1)
sub("backend/src/tinternship_backend/__init__.py", r'^__version__ = "[^"]+"', f'__version__ = "{v}"', 1)
sub("backend/uv.lock", r'(^name = "tinternship-backend"\nversion = )"[^"]+"', rf'\g<1>"{v}"', 1)
PY
echo "version set to $VERSION"
