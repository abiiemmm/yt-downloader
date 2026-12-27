FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY scripts/setup.mjs ./scripts/
RUN npm ci && npm run setup
COPY . .
RUN BUILD_STANDALONE=1 npm run build

FROM node:24-alpine AS runner
WORKDIR /app
RUN apk add --no-cache ffmpeg python3
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder --chmod=755 /app/.tools/yt-dlp ./.tools/yt-dlp
USER node
RUN .tools/yt-dlp --version && ffmpeg -version && ffprobe -version
EXPOSE 3000
CMD ["node", "server.js"]
