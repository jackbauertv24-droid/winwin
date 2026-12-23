#!/usr/bin/env bash
# Puts the commentary model at $MODEL_DIR/$MODEL_FILE, downloading it only if
# it is missing or its checksum is wrong. Public file, no account needed.
set -euo pipefail
: "${MODEL_DIR:=models}"
: "${MODEL_REPO:=ggml-org/gemma-4-E2B-it-GGUF}"
: "${MODEL_FILE:=gemma-4-E2B-it-Q4_0.gguf}"
: "${MODEL_SHA256:=8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52}"
path="$MODEL_DIR/$MODEL_FILE"
mkdir -p "$MODEL_DIR"
if [ -f "$path" ] && echo "$MODEL_SHA256  $path" | sha256sum -c --status; then
  echo "model already present and verified"
  exit 0
fi
echo "downloading $MODEL_FILE"
curl --fail --location --retry 3 --silent --show-error -o "$path.part" \
  "https://huggingface.co/$MODEL_REPO/resolve/main/$MODEL_FILE"
echo "$MODEL_SHA256  $path.part" | sha256sum -c -
mv "$path.part" "$path"
