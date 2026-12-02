#!/usr/bin/env bash
# Pulls this repository, rebuilds and restarts the stack on the server: ./deploy/update.sh
#
# Two overlays, chosen by COMPOSE_OVERLAY (set it in deploy/.env.prod, or in the environment):
#   compose.prod.yaml  (default) dedicated box: this stack runs its own Caddy on 80/443
#   compose.edge.yaml  shared box: publishes no ports, joins the external proxy-net, and an
#                      already-running edge Caddy (e.g. the caddy stack) serves it
set -euo pipefail
cd "$(dirname "$0")/.."
ENV_FILE=deploy/.env.prod
set -a; . "./$ENV_FILE"; set +a

OVERLAY="deploy/${COMPOSE_OVERLAY:-compose.prod.yaml}"
if [ ! -r "$OVERLAY" ]; then
  echo "overlay not found: $OVERLAY" >&2
  exit 1
fi
COMPOSE=(docker compose --env-file "$ENV_FILE" -f compose.yaml -f "$OVERLAY")

# Read the resolved service list once: it both proves the overlay interpolates and tells us
# whether this deploy would start its own edge.
if ! services="$("${COMPOSE[@]}" config --services 2>&1)"; then
  echo "compose config failed for $OVERLAY:" >&2
  printf '%s\n' "$services" >&2
  exit 1
fi

# Footgun guard: an overlay that ships a Caddy must not take 80/443 away from another stack.
# A shared box that accidentally deploys compose.prod.yaml would otherwise fight the edge proxy.
if printf '%s\n' "$services" | grep -qx caddy; then
  project="$(basename "$PWD")"
  for port in 80 443; do
    holders="$(docker ps --filter "publish=$port" --format '{{.Names}}' | grep -v "^${project}-" || true)"
    if [ -n "$holders" ]; then
      echo "refusing to deploy: port $port is already published by:" >&2
      printf '  %s\n' $holders >&2
      echo "this overlay ($OVERLAY) starts its own Caddy. On a shared box set" >&2
      echo "COMPOSE_OVERLAY=compose.edge.yaml in $ENV_FILE and let the existing edge proxy serve this stack." >&2
      exit 1
    fi
  done
fi

if [ "${UPDATE_DRY_RUN:-0}" = "1" ]; then
  echo "dry-run: overlay=$OVERLAY services=$(printf '%s ' $services)"
  echo "dry-run: would run ${COMPOSE[*]} up -d --build"
  exit 0
fi

git pull --ff-only
"${COMPOSE[@]}" up -d --build
"${COMPOSE[@]}" ps
