# Cadence online (Render, free plan): ONE container with the two processes
# the demo already runs on a laptop (webapp/scripts/demo-up.sh):
#   1. MUCA-Server, coordinator on, listening only inside the container (:8000)
#   2. the web adapter, public on $PORT (Render sets it), talking to 1
#   3. the frontend (built here, stage "webapp"), served by the adapter on the
#      same address: one link for the whole app, no CORS, the socket on the
#      same host. The Vercel site stays as a landing-only preview.
#
# Built by GitHub Actions (.github/workflows/ci.yml) from the branch
# gitlab-dev, which holds this project plus a copy of muca-server in
# vendor/muca-server (deploy/render/update-vendor.sh).
FROM node:22-slim AS webapp
WORKDIR /webapp
COPY prototype/webapp/package.json prototype/webapp/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY prototype/webapp/ ./
# Same origin: the app calls /api and /ws on the address that served it.
RUN npx tsc -b && npx vite build && node scripts/copy-film.mjs

FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# libopus: discord.py loads it at runtime to decode the voice call
# (voice/capture.py). Missing on Render until 21/12: the bot joined the call,
# its packet router died on the first packet (OpusNotLoaded) and nothing said
# was ever transcribed.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libopus0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# MUCA-Server (the brain), the same install as its own Dockerfile.
COPY vendor/muca-server/pyproject.toml vendor/muca-server/README.md /src/muca-server/
COPY vendor/muca-server/muca_server /src/muca-server/muca_server
RUN pip install "/src/muca-server[server,openai,storage]"

# MULCA (the web adapter), without the -e line that points to the sibling clone.
COPY prototype/requirements.txt ./
RUN grep -v -- '-e ../../MUCA-Server' requirements.txt > /tmp/requirements.txt \
    && pip install -r /tmp/requirements.txt
COPY prototype/mulca_discord ./mulca_discord
# Fails the build now, not at the first request, if something is missing.
RUN python -c "import muca_server.run_server, mulca_discord.web, mulca_discord.slack.__main__, slack_sdk.socket_mode.aiohttp, mulca_discord.voice.bridge, discord.opus; discord.opus._load_default() or exit('libopus not found')"

COPY --from=webapp /webapp/dist /app/webapp/dist
COPY deploy/render/start.sh deploy/render/snapshot.py /app/
RUN useradd --system --no-create-home cadence && mkdir -p /data && chown cadence /data /app

# The free plan has no persistent disk: /data is emptied at every restart
# or redeploy (accounts, spaces, memory, project state). With
# CADENCE_SNAPSHOT_URL set in Render, snapshot.py keeps a copy in Azure Blob
# Storage and brings it back at the start; without it, the limit stays.
ENV MUCA_DB_DIR=/data/muca \
    MUCA_SERVER_HOST=127.0.0.1 \
    MUCA_SERVER_PORT=8000 \
    MUCA_SERVER_URL=ws://127.0.0.1:8000/ \
    MULCA_WEB_DB=/data/web.sqlite3 \
    MULCA_WEB_HOST=0.0.0.0 \
    MULCA_WEB_STATIC=/app/webapp/dist \
    MULCA_WEB_FILM=/app/webapp/dist/film \
    MUCA_LOG_LEVEL=INFO

USER cadence
CMD ["sh", "/app/start.sh"]
