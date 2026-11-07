# ====================================================================
# DigitalDesire Editorial Glamour & 4K Cinema Streaming Vault
# Production Container Image with FFmpeg & Node.js 22 LTS
# ====================================================================
FROM node:22-bookworm-slim

# Install ffmpeg and ffprobe for WebP thumbnail generation and video metadata
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
 && rm -rf /var/lib/apt/lists/*

# Runtime environment defaults
ENV NODE_ENV=production \
    PORT=3001 \
    HOST=0.0.0.0

WORKDIR /app

# Install production dependencies first (layer cached)
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy application source code and client files
COPY server/ ./server/
COPY client/ ./client/
COPY config.json ./

# Pre-create data, cache, and mount points with non-root ownership
RUN mkdir -p /app/data /app/cache/thumbs /app/media \
    && chown -R node:node /app

# Switch to non-privileged user for security
USER node

# Native zero-dependency healthcheck using Node.js built-in fetch
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/api/stats').then(r => r.ok ? process.exit(0) : process.exit(1)).catch(() => process.exit(1))"

# Expose HTTP port
EXPOSE 3001

# Start server
CMD ["node", "server/app.js"]
