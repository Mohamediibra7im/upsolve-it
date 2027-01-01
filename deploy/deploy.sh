#!/usr/bin/env bash
# Updates the site on the server to the newest `main`. Jenkins runs it over SSH,
# and only after every check passed.
#
# It runs as root, so the server uses its own copy: changing this file does
# nothing until someone installs it again (see "Deployment" in README.md).
# Other people can read the Jenkins logs: never print container logs or
# .env.api from here.
set -euo pipefail
# The image keeps the modes of the files it copies, and its user must read them.
umask 022

exec 9>/run/deploy-upsolve.lock
flock 9

cd /home/mohamed/upsolve-it
sudo -H -u mohamed git pull --ff-only origin main

healthy() {
  for _ in $(seq 30); do
    curl -fsS -o /dev/null --max-time 5 http://127.0.0.1:3010/api/health/ready 2>/dev/null && return
    sleep 2
  done
  return 1
}

if docker image inspect upsolve-it:latest >/dev/null 2>&1; then
  docker tag upsolve-it:latest upsolve-it:previous
fi

# compose.yaml names the image upsolve-it. A build that fails leaves the name on
# the old image and stops here, with the old containers still running.
docker compose build --quiet

if ! docker compose up -d --no-build || ! healthy; then
  echo "The new version is not healthy. Going back to the previous one."
  docker tag upsolve-it:previous upsolve-it:latest
  docker compose up -d --no-build
  healthy || echo "The previous version is not healthy either: look at the server now."
  exit 1
fi

# Only our own leftovers: other sites share this server.
docker image prune -f --filter label=app=upsolve-it
echo "Deployed $(sudo -H -u mohamed git rev-parse --short HEAD)"
