# syntax=docker/dockerfile:1

FROM oven/bun:1.4.5-alpine AS base

# Install dependencies
FROM base AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Build the application
FROM base AS builder
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run build

# Shared runtime configuration
FROM base AS runtime-base
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    BUN_JSC_useJIT=0

ARG SENTRY_RELEASE
ENV SENTRY_RELEASE=${SENTRY_RELEASE}

USER bun
EXPOSE 3000
CMD ["bun", "--smol", ".output/server/index.mjs"]

# Runtime image from a prebuilt `.output` (used by CI with target=prebuilt)
FROM runtime-base AS prebuilt
COPY --chown=bun:bun .output ./.output

# Production image built from source (default target)
FROM runtime-base AS runner
COPY --from=builder --chown=bun:bun /app/.output ./.output
