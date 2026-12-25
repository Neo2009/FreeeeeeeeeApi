#!/usr/bin/env bash
# Build the FreeeeeeeeeApi x86_64 fnOS package and its embedded container image.
#
# Requirements: Docker (BuildKit / buildx), fnpack 1.3.4, gzip, shasum.
# Usage: FNPACK=/path/to/fnpack deploy/fnos/build-fpk.sh
# Or reuse an already exported image: FAPI_IMAGE_TAR=../artifacts/freeeeeeeeeapi-linux-amd64.tar.gz
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT="${FAPI_OUT_DIR:-${OUT_DIR:-$ROOT/../artifacts}}"
IMAGE="${FAPI_IMAGE:-freeeeeeeeeapi:3.2.6-fnos1}"
FPK_VERSION="3.2.6-1"
FNpack="${FNPACK:-fnpack}"
IMAGE_TAR="${FAPI_IMAGE_TAR:-}"
IMAGE_FILE="freeeeeeeeeapi-linux-amd64.tar.gz"
FPK_FILE="FreeeeeeeeeApi_${FPK_VERSION}_x86.fpk"

if [ -z "$IMAGE_TAR" ] && ! command -v docker >/dev/null 2>&1; then
  echo "docker not found (or set FAPI_IMAGE_TAR to an existing image tar.gz)" >&2
  exit 1
fi
if ! command -v "$FNpack" >/dev/null 2>&1 && [ ! -x "$FNpack" ]; then
  echo "fnpack not found (set FNPACK=/path/to/fnpack)" >&2
  exit 1
fi

mkdir -p "$OUT"
WORK="$OUT/work"
rm -rf "$WORK"
mkdir -p "$WORK"

if [ -n "$IMAGE_TAR" ]; then
  echo "[image] Using the provided archive $IMAGE_TAR"
  source_tar="$(cd "$(dirname "$IMAGE_TAR")" && pwd)/$(basename "$IMAGE_TAR")"
  dest_tar="$OUT/$IMAGE_FILE"
  if [ ! "$source_tar" -ef "$dest_tar" ]; then cp "$source_tar" "$dest_tar"; fi
else
  echo "[image] Building linux/amd64 image $IMAGE"
  docker buildx build --platform linux/amd64 --load --provenance=false --sbom=false \
    -f "$ROOT/deploy/fnos/Dockerfile" -t "$IMAGE" "$ROOT"

  echo "[image] Exporting the image for offline FPK installation"
  docker save "$IMAGE" | gzip -1 > "$OUT/$IMAGE_FILE"
fi

echo "[fpk] Staging the fnOS package"
cp -a "$ROOT/deploy/fnos/fpk" "$WORK/freeeeeeeeeapi"
cp "$OUT/$IMAGE_FILE" "$WORK/freeeeeeeeeapi/app/docker/freeeeeeeeeapi-image.tar.gz"

echo "[fpk] Building the unsigned package"
(
  cd "$WORK/freeeeeeeeeapi"
  "$FNpack" build --nosign
)
cp "$WORK/freeeeeeeeeapi/freeeeeeeeeapi.fpk" "$OUT/$FPK_FILE"

(
  cd "$OUT"
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$FPK_FILE" "$IMAGE_FILE" > SHA256SUMS
  else
    sha256sum "$FPK_FILE" "$IMAGE_FILE" > SHA256SUMS
  fi
)

echo
echo "Artifacts:"
ls -lh "$OUT/$FPK_FILE" "$OUT/$IMAGE_FILE" "$OUT/SHA256SUMS"
