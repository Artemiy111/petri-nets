# Registry prefix can be overridden with --build-arg when Docker Hub is unreachable.
ARG BUN_REGISTRY=oven/bun

FROM ${BUN_REGISTRY}:1.4.5-alpine AS base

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

# Shared runtime configuration.
# AOT compilation is experimental and lives only in Bun canary for now.
FROM ${BUN_REGISTRY}:canary-alpine AS runtime-base
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    BUN_JSC_useJIT=0

ARG SENTRY_RELEASE
ENV SENTRY_RELEASE=${SENTRY_RELEASE}

EXPOSE 3000
CMD ["bun", "--smol", ".output/server/index.mjs"]

# Runtime image from a prebuilt `.output` (used by CI with target=prebuilt)
FROM runtime-base AS prebuilt
COPY --chown=bun:bun .output ./.output
RUN sed -i 's|globalThis.__nitro_main__ = import.meta.url;|globalThis.__nitro_main__ = new URL("./.output/server/index.mjs", "file://" + process.cwd() + "/").href;|' .output/server/index.mjs \
    && bun build --compile --aot .output/server/index.mjs --outfile ./server-aot
USER bun
CMD ["/app/server-aot"]

# Production image built from source (default target)
FROM runtime-base AS runner
COPY --from=builder --chown=bun:bun /app/.output ./.output
# Nitro serves public files relative to its entry module URL. In a compiled
# executable that URL is virtual, so point it at the real .output on disk.
RUN sed -i 's|globalThis.__nitro_main__ = import.meta.url;|globalThis.__nitro_main__ = new URL("./.output/server/index.mjs", "file://" + process.cwd() + "/").href;|' .output/server/index.mjs \
    && bun build --compile --aot .output/server/index.mjs --outfile ./server-aot
USER bun
CMD ["/app/server-aot"]
