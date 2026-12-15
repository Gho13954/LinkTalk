#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
dest="${LINKTALK_PUBLISH_DIR:-$PWD/../LocalServer/LinkTalk}"
build=$(mktemp -d "${TMPDIR:-/tmp}/linktalk-publish.XXXXXXXX")
trap 'find "$build" -depth -delete' EXIT
if [ "$#" -eq 0 ]; then set -- win-x64 osx-arm64 linux-x64; fi
for rid do
  case "$rid" in
    win-*) program=LinkTalk.exe ;;
    osx-*|linux-*) program=LinkTalk ;;
    *) echo "Unknown target: $rid" >&2; exit 1 ;;
  esac
  dotnet publish LinkTalk.WebAPI -c Release -r "$rid" --self-contained true \
    --artifacts-path "$build" -p:PublishSingleFile=true -o "$build/out/$rid" --nologo -v:q
  case "$rid" in
    osx-*) python3 scripts/sign_macos.py "$build/out/$rid/$program" ;;
  esac
  target="$dest/$rid"
  mkdir -p "$target"
  cp "$build/out/$rid/$program" "$target/$program.new"
  mv -f "$target/$program.new" "$target/$program"
  if [ ! -f "$target/appsettings.json" ]; then
    cp "$build/out/$rid/appsettings.json" "$target/"
  fi
  echo "Published $target"
done
cp README.md "$dest/"
