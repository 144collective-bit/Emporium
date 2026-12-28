#!/usr/bin/env bash
# Lays out the `deploy` branch, which Hostinger puts online (.github/workflows/build-site.yml):
#   dist/          the finished site
#   package.json   nothing to install; its "build" only checks the site and its texture list are there
# Usage: bash scripts/pack-deploy.sh <finished site> <new folder>
set -euo pipefail
site=$1
out=$2
grep -q 'id="city-tex"' "$site/index.html" || { echo "$site/index.html has no texture list: not published"; exit 1; }
mkdir "$out"
cp -R "$site" "$out/dist"
cat > "$out/package.json" <<'JSON'
{
  "name": "degenemporium-site",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "build": "grep -q city-tex dist/index.html"
  }
}
JSON
