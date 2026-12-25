# ==============================================================================
# StudioSites Multi-Studio Archive & Streaming Ecosystem
# Base Container Image with Node.js 22 (Native SQLite) & FFmpeg
# ==============================================================================
FROM node:22-bookworm-slim

# Install system dependencies: FFmpeg for video processing/scrubbing, curl for healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install monorepo root dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy shared core engine, utilities, and ecosystem bridge
COPY core/ ./core/
COPY scripts/ ./scripts/

# Copy all studio vaults
COPY AdultSite/ ./AdultSite/
COPY CinemaVault/ ./CinemaVault/
COPY DigitalDesire/ ./DigitalDesire/
COPY Girlsway/ ./Girlsway/
COPY GiveMePink/ ./GiveMePink/
COPY MetArtArchive/ ./MetArtArchive/
COPY PenthouseArchive/ ./PenthouseArchive/
COPY TwistysArchive/ ./TwistysArchive/
COPY WeLiveTogether/ ./WeLiveTogether/

ENV NODE_ENV=production
ENV HOST=0.0.0.0

# Ensure non-root runtime user owns application and writable data/cache dirs
RUN chown -R node:node /app
USER node

# Expose official studio ports (3000 to 3010)
EXPOSE 3000 3001 3002 3003 3004 3005 3006 3007 3010

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/healthz || exit 1

# Default command launches all portals concurrently if run standalone
CMD ["node", "scripts/start_all.js"]

