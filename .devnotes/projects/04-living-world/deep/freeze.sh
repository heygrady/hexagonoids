#!/bin/sh
# freeze.sh <name>: keeps the packages as they are packed now, for runs that go on while the packages change.
cd "$(dirname "$0")/../../../.." || exit 1
to=".devnotes/projects/04-living-world/out/builds/$1/node_modules/@heygrady"
for name in engine environment demo; do
  mkdir -p "$to/hexagonoids-$name"
  cp -R "packages/hexagonoids-$name/dist" "packages/hexagonoids-$name/package.json" "$to/hexagonoids-$name/"
done
