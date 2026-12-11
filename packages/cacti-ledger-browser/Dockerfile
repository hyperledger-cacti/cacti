# No `# syntax=` frontend directive on purpose: only classic instructions
# are used, and pulling the dockerfile frontend image adds a registry
# round-trip that can fail in restricted networks.
#
# Production image for @hyperledger-cacti/cacti-ledger-browser.
#
# Multi-stage:
#   1. "builder"  - node:22-alpine, `yarn install` from the repository's
#                   lockfile + `vite build` with no build-time env at all
#                   (never real keys).
#   2. "serve"    - nginx:1.27-alpine, the dist/ bundle + a default no-op
#                   /config.js, hardened nginx.conf (security headers, SPA
#                   fallback, gzip, no server tokens), non-root.
#
# Build context: the REPOSITORY ROOT, so that the image installs exactly the
# dependency versions (and checksums) pinned in the repository's yarn.lock.
# Dockerfile.dockerignore keeps the context down to the files used below.
#
# Build (from the repository root):
#   docker build -f packages/cacti-ledger-browser/Dockerfile -t cacti-ledger-browser .
# Run:    docker run -p 8080:8080 cacti-ledger-browser
# Retarget environments at runtime by overwriting /config.js (see
# public/config.example.js) - no rebuild needed.

###############################################################################
# Stage 1: build the production bundle
###############################################################################
FROM node:22-alpine AS builder

WORKDIR /repo

# Repository tooling: the pinned Yarn release and its settings, the root
# manifest (dependency `resolutions`) and the lockfile.
COPY .yarnrc.yml yarn.lock package.json tsconfig.base.json ./
COPY .yarn/releases .yarn/releases
COPY .yarn/plugins .yarn/plugins
COPY .yarn/patches .yarn/patches

# Manifest only, so source edits don't bust the install layer.
COPY packages/cacti-ledger-browser/package.json packages/cacti-ledger-browser/

# The app depends on no other workspace, so install it alone: the other
# workspaces and the root's own development tools are dropped from the root
# manifest first, as are its scripts (a `preinstall` that downloads Foundry,
# which Yarn would run despite `enableScripts: false`). Yarn then trims the lockfile to match, which is why
# `--immutable` cannot be used here. The check after the install enforces the
# same thing: it fails the build if Yarn resolved anything that is not in the
# repository's lockfile (i.e. package.json and yarn.lock are out of sync).
RUN node -e 'const fs=require("fs");const p=JSON.parse(fs.readFileSync("package.json","utf8"));p.workspaces=["packages/cacti-ledger-browser"];delete p.dependencies;delete p.devDependencies;delete p.scripts;fs.writeFileSync("package.json",JSON.stringify(p,null,2))' \
 && grep "^  resolution:" yarn.lock > /tmp/locked-resolutions \
 && YARN_ENABLE_IMMUTABLE_INSTALLS=false node .yarn/releases/yarn-*.cjs install \
 && if grep "^  resolution:" yarn.lock | grep -v "@workspace:" | grep -vxFf /tmp/locked-resolutions; then \
      echo "ERROR: the dependencies above are not in the repository's yarn.lock - run 'yarn install' and commit it" >&2; \
      exit 1; \
    fi

# Sources; `vite build` only (type-checking is a repo CI gate, not needed
# to emit the bundle). No .env: every VITE_* value is optional (built-in
# local-first defaults) and real endpoints arrive at RUNTIME via /config.js.
WORKDIR /repo/packages/cacti-ledger-browser
COPY packages/cacti-ledger-browser/index.html packages/cacti-ledger-browser/vite.config.mts packages/cacti-ledger-browser/tsconfig.json ./
COPY packages/cacti-ledger-browser/public ./public
COPY packages/cacti-ledger-browser/src ./src
RUN node /repo/.yarn/releases/yarn-*.cjs run build:prod:frontend

###############################################################################
# Stage 2: serve the bundle
###############################################################################
FROM nginx:1.27-alpine AS serve

LABEL org.opencontainers.image.title="Cacti Ledger Browser" \
      org.opencontainers.image.description="Cacti GUI for visualizing ledger data (static production bundle on nginx)" \
      org.opencontainers.image.licenses="Apache-2.0" \
      org.opencontainers.image.source="https://github.com/hyperledger-cacti/cacti"

COPY packages/cacti-ledger-browser/nginx.conf /etc/nginx/nginx.conf
COPY --from=builder /repo/packages/cacti-ledger-browser/dist /usr/share/nginx/html

# Default no-op runtime configuration (the bundle then uses its build-time
# placeholder values). Operators retarget environments by bind-mounting or
# overwriting this file - see public/config.example.js for every key.
# config.example.js ships next to it as the documented template.
RUN printf 'window.__LEDGER_BROWSER_CONFIG__ = {};\n' \
      > /usr/share/nginx/html/config.js \
    && chown -R nginx:nginx /usr/share/nginx/html /var/cache/nginx

# Unprivileged runtime (nginx:alpine entrypoint skips its root-side setup
# when already non-root; pid and temp paths are writable via /tmp and the
# chown above, and the listener binds 8080, not privileged 80).
USER nginx

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

EXPOSE 8080
