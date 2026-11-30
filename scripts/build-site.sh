#!/usr/bin/env bash
# Collects the deployable game files into _site/ for GitHub Pages.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site && mkdir -p _site
# The build inlines src/ into one file: prefer dist/index.html, fall back to ./index.html.
if [ -f dist/index.html ]; then cp -r dist/. _site/
elif [ -f index.html ]; then cp index.html _site/; for d in version.json assets favicon.ico; do [ -e "$d" ] && cp -r "$d" _site/; done
else echo "no built index.html (dist/ or root)" >&2; exit 1; fi
touch _site/.nojekyll
# Latest CI screenshots, viewable at /ci/
if [ -d test-results/screens ]; then
  mkdir -p _site/ci && cp test-results/screens/*.png _site/ci/ 2>/dev/null || true
  {
    echo '<!doctype html><meta charset=utf-8><title>Rivals CI screenshots</title><body style="background:#111;color:#eee;font:14px sans-serif">'
    echo "<h1>CI screenshots</h1><p>commit ${GITHUB_SHA:-local}</p>"
    for f in _site/ci/*.png; do n=$(basename "$f"); echo "<figure><img src=\"$n\" style=\"max-width:100%\"><figcaption>$n</figcaption></figure>"; done
  } > _site/ci/index.html
fi
echo "site ready:"; ls -R _site
