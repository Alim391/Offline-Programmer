#!/bin/sh
# Builds vendor/engines/csharp: the .NET runtime, the class library and the C# compiler (Roslyn) for the browser.
# Needs the .NET SDK 10.   sh tools/engines/build_csharp.sh <scratch folder>
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; OUT="$HERE/../../vendor/engines/csharp"
mkdir -p "$1"; W="$(cd "$1" && pwd)"; rm -rf "$W/src" "$W/out"; cp -r "$HERE/csharp" "$W/src"
dotnet publish "$W/src" -c Release -o "$W/out" -nologo -v q
rm -rf "$OUT"; mkdir -p "$OUT"
for f in "$W"/out/wwwroot/_framework/*; do case "$f" in
  *.map|*.gz|*.br) ;;
  *.js) cp "$f" "$OUT/" ;;
  *) gzip -9nc "$f" > "$OUT/$(basename "$f").gz" ;;
esac; done
# Descriptions of the class library for the compiler, without the parts that make no sense in a browser.
REF="$(dirname "$(readlink -f "$(command -v dotnet)")")/packs/Microsoft.NETCore.App.Ref"
REF="$REF/$(ls "$REF" | sort -V | tail -1)/ref/net10.0"
(cd "$REF" && ls *.dll | grep -vE '^(Microsoft\.(VisualBasic|Win32)|System\.(Data|Web|ServiceProcess|Windows|Transactions|Runtime\.InteropServices\.JavaScript)|WindowsBase|mscorlib|netstandard|System\.dll|System\.Core)' | tar --format=ustar --mtime=2026-01-01 --owner=0 --group=0 --numeric-owner -cf - -T -) | gzip -9n > "$OUT/refs.tar.gz"
cp "$(dirname "$(readlink -f "$(command -v dotnet)")")/LICENSE.txt" "$(dirname "$(readlink -f "$(command -v dotnet)")")/ThirdPartyNotices.txt" "$OUT/"
du -sh "$OUT"
