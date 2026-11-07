FROM node:22-alpine

RUN apk add --no-cache ffmpeg

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY server/ ./server/
COPY client/ ./client/
COPY scripts/ ./scripts/
COPY config.example.json ./config.example.json

RUN mkdir -p data cache media && chown -R node:node /app

USER node

EXPOSE 3005

ENV PORT=3005 \
    NODE_ENV=production \
    DB_PATH=/app/data/library.sqlite \
    DATA_DIR=/app/data \
    CACHE_DIR=/app/cache \
    MEDIA_DIR=/app/media

CMD ["node", "server/app.js"]
