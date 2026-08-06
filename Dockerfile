# Multi-stage build for Next.js YouTube Downloader
# Includes yt-dlp and ffmpeg for downloading and merging video+audio

FROM node:20-alpine AS base

# Pin yt-dlp to a known version for reproducible builds; bump deliberately.
ARG YTDLP_VERSION=2026.07.04

# Install ffmpeg (from official Alpine repos) and python3 for yt-dlp
RUN apk add --no-cache ffmpeg python3 curl

# Install yt-dlp binary
RUN curl -L "https://github.com/yt-dlp/yt-dlp/releases/download/${YTDLP_VERSION}/yt-dlp" -o /usr/local/bin/yt-dlp \
    && chmod a+rx /usr/local/bin/yt-dlp

# Verify
RUN yt-dlp --version && ffmpeg -version | head -1

# =================================================================
# Dependencies stage
FROM base AS deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# =================================================================
# Builder stage
FROM base AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Build the application
ENV NEXT_TELEMETRY_DISABLED 1
RUN npm run build

# =================================================================
# Runner stage
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1
ENV PORT 3000
ENV HOSTNAME "0.0.0.0"
ENV YOUTUBE_DL_PATH /usr/local/bin/yt-dlp
ENV YOUTUBE_DL_SKIP_DOWNLOAD true

# Copy production node_modules
COPY --from=deps /app/node_modules ./node_modules

# Copy built application
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Create non-root user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Set permissions
RUN chown -R nextjs:nodejs /app
USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]
