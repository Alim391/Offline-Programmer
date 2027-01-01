#!/bin/sh
# Builds vendor/engines/typescript: the TypeScript compiler and the descriptions of the JavaScript library.
# sh tools/engines/build_typescript.sh <scratch folder>
set -e
OUT="$(cd "$(dirname "$0")/../.." && pwd)/vendor/engines/typescript"
mkdir -p "$1" "$OUT"; cd "$1"; npm pack typescript@5.9.3 >/dev/null 2>&1; tar xzf typescript-5.9.3.tgz
gzip -9nc package/lib/typescript.js > "$OUT/typescript.js.gz"
# The browser page library (lib.dom) is left out: it is large, and programs here have no page.
tar --format=ustar --sort=name --mtime=2026-01-01 --owner=0 --group=0 --numeric-owner -cf - -C package/lib $(cd package/lib && ls lib.es*.d.ts lib.decorators*.d.ts | grep -v full) | gzip -9n > "$OUT/lib.tar.gz"
cp package/LICENSE.txt "$OUT/"; ls -la "$OUT"
