#!/usr/bin/env bash
# Publish kaleem.dev from this computer: build here, upload only the changed files to Cloudflare (npx wrangler login once).
# What goes live is always what is on GitHub: the folder must be clean and at origin/master.
set -euo pipefail
cd "$(dirname "$0")/.."
git fetch -q origin master
[ -z "$(git status --porcelain)" ] || { echo "Not published: commit the changes first."; git status --short; exit 1; }
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/master)" ] || { echo "Not published: push this commit to master first."; exit 1; }
unset PUBLIC_DEMO_URL CF_PAGES_BRANCH
rm -rf dist
npm run build
[ -s dist/_worker.js/index.js ] && [ -s dist/en/bear-demo/index.html ] || { echo "Not published: the build is not whole."; exit 1; }
node_modules/.bin/wrangler deploy --message "$(git log -1 --format='%h %s' | cut -c1-100)"
for page in / /en/ /bear-demo/ /en/bear-demo/ /en/medical-bear/; do
  code=$(curl -sL -o /dev/null -w '%{http_code}' "https://kaleem.dev$page"); echo "$code $page"; [ "$code" = 200 ] || bad=1
done
[ -z "${bad:-}" ] || { echo "A page doesn't answer. Go back: npx wrangler rollback"; exit 1; }
