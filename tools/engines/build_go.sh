#!/bin/sh
# Builds vendor/engines/go: the Go compiler and linker as wasm programs plus the compiled standard library.
# Needs Go installed (the same version ends up in the app).   sh tools/engines/build_go.sh <scratch folder>
set -e
OUT="$(cd "$(dirname "$0")/../.." && pwd)/vendor/engines/go"
mkdir -p "$1"; W="$(cd "$1" && pwd)"; SRC="$(go env GOROOT)/src"
export GOOS=wasip1 GOARCH=wasm CGO_ENABLED=0
# Only the wasm code generator is needed; the other processors double the size.
OTHER='amd64|arm|arm64|loong64|mips|mips64|ppc64|riscv64|s390x|x86'
sed -E "/\"cmd\/compile\/internal\/($OTHER)\"/d; /^	\"[a-z0-9]+\": +($OTHER)\.Init,/d" "$SRC/cmd/compile/main.go" > "$W/compile.go"
sed -E "/\"cmd\/link\/internal\/($OTHER)\"/d; /^	case \"(386|amd64|arm|arm64|loong64|mips|mips64|ppc64|riscv64|s390x)\"/,/Init\(\)/d" "$SRC/cmd/link/main.go" > "$W/link.go"
printf '{"Replace":{"%s":"%s","%s":"%s"}}' "$SRC/cmd/compile/main.go" "$W/compile.go" "$SRC/cmd/link/main.go" "$W/link.go" > "$W/overlay.json"
for c in compile link; do go build -overlay "$W/overlay.json" -trimpath -ldflags="-s -w" -o "$W/$c.wasm" "cmd/$c" & done; wait
# No network packages: a browser page has no sockets.
PKGS="bufio bytes cmp compress/gzip container/heap container/list container/ring context crypto/aes crypto/cipher crypto/hmac crypto/md5
crypto/rand crypto/sha1 crypto/sha256 crypto/sha512 encoding/base32 encoding/base64 encoding/binary encoding/csv encoding/hex encoding/json encoding/xml errors
flag fmt hash/crc32 hash/fnv hash/maphash html io io/fs iter log log/slog maps math math/big math/bits math/cmplx math/rand math/rand/v2
net/url os os/signal path path/filepath reflect regexp runtime runtime/debug slices sort strconv strings sync sync/atomic
text/tabwriter text/template time unicode unicode/utf16 unicode/utf8 unique unsafe"
rm -rf "$W/pkg"; mkdir -p "$W/pkg" "$OUT"
# shellcheck disable=SC2086
go list -export -trimpath -deps -f '{{if .Export}}{{.ImportPath}} {{.Export}}{{end}}' $PKGS | while read -r name file; do
  mkdir -p "$W/pkg/$(dirname "$name")"; cp "$file" "$W/pkg/$name.a"
done
chmod -R u+w "$W/pkg"
tar --format=ustar --sort=name --mtime=2026-01-01 --owner=0 --group=0 --numeric-owner --mode=644 -cf "$W/pkg.tar" -C "$W/pkg" .
rm -f "$OUT"/*
for f in compile.wasm link.wasm pkg.tar; do gzip -9nc "$W/$f" > "$OUT/$f.gz" & done; wait
cp "$SRC/../LICENSE" "$OUT/LICENSE"; go version > "$OUT/VERSION"
ls -la "$W"/*.wasm "$W/pkg.tar" "$OUT"
