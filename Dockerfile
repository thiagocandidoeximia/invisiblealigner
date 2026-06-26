# syntax=docker/dockerfile:1.7

# ---------- deps ----------
FROM node:20-slim AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json* ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund

# ---------- builder ----------
FROM node:20-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Stub env vars so `next build` doesn't fail on the data-fetching paths it
# inspects at build time. Real env values come from the runtime container.
ENV DATABASE_URL=postgres://stub:stub@stub/stub \
    AUTH_SECRET=build-only \
    OPENAI_API_KEY=sk-build \
    S3_BUCKET=invisalign \
    CRON_SECRET=build
RUN npx next build

# ---------- runtime ----------
FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN groupadd -r app && useradd -r -g app -m -d /home/app app

# Standalone Next.js output (server.js + minimal node_modules)
COPY --from=builder --chown=app:app /app/.next/standalone ./
COPY --from=builder --chown=app:app /app/.next/static ./.next/static
COPY --from=builder --chown=app:app /app/public ./public
# DB migrations are applied by the Next.js instrumentation hook on boot;
# the SQL files have to be present in the image.
COPY --from=builder --chown=app:app /app/drizzle ./drizzle

COPY --chown=app:app docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

USER app
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["node", "server.js"]
