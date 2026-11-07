FROM node:22-alpine

RUN apk add --no-cache ffmpeg

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

EXPOSE 3010

ENV PORT=3010
ENV HOST=0.0.0.0
ENV NODE_ENV=production

CMD ["node", "server/app.js"]
