#!/usr/bin/env sh
# Lightweight Gradle 8.9 bootstrapper for systems without a local Gradle install.
set -eu
VERSION="8.9"
DIST="gradle-$VERSION"
ROOT="${GRADLE_USER_HOME:-$HOME/.gradle}/wrapper/dists/$DIST-bin/local"
HOME_DIR="$ROOT/$DIST"
if [ ! -x "$HOME_DIR/bin/gradle" ]; then
  mkdir -p "$ROOT"
  ZIP="$ROOT/$DIST-bin.zip"
  if command -v curl >/dev/null 2>&1; then
    curl -fL "https://services.gradle.org/distributions/$DIST-bin.zip" -o "$ZIP"
  elif command -v wget >/dev/null 2>&1; then
    wget -O "$ZIP" "https://services.gradle.org/distributions/$DIST-bin.zip"
  else
    echo "Bitte curl oder wget installieren." >&2
    exit 1
  fi
  unzip -q -o "$ZIP" -d "$ROOT"
  rm -f "$ZIP"
fi
exec "$HOME_DIR/bin/gradle" "$@"
