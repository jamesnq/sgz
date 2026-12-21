# syntax=docker/dockerfile:1
# Next.js standalone + Payload CMS multi-stage production image.
# Requires `output: 'standalone'` in next.config.js.

FROM node:24-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

FROM base AS pnpm-base
RUN npm install -g pnpm@10.33.0

# Install dependencies only when lockfile, package.json, or patch scripts change
FROM pnpm-base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json pnpm-lock.yaml* .npmrc* ./
# postinstall runs `node scripts/patch-payload-auth.js`, so scripts/ must be present before install
COPY scripts ./scripts

RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  if [ -f pnpm-lock.yaml ]; then pnpm i --frozen-lockfile --store-dir=/pnpm/store; \
  else echo "pnpm-lock.yaml not found." && exit 1; \
  fi

# Rebuild the source code only when needed
FROM pnpm-base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Public (non-secret) variables inlined into the Next.js client bundle and next-sitemap.
# Never pass server secrets (DATABASE_URI, PAYLOAD_SECRET, PAYOS_*, etc.) as build args.
ARG SKIP_ENV_VALIDATION=1
ARG NODE_MAX_OLD_SPACE_SIZE=3072
ARG NEXT_PUBLIC_SERVER_URL
ARG NEXT_PUBLIC_SITE_NAME
ARG NEXT_PUBLIC_CHATWOOT_WEBSITE_TOKEN
ARG NEXT_PUBLIC_CHATWOOT_BASE_URL
ARG NEXT_PUBLIC_NOVU_APPLICATION_IDENTIFIER
ARG NEXT_PUBLIC_EMAIL_CONTACT
ARG NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_POSTHOG_HOST
ARG NEXT_PUBLIC_MEILI_HOST
ARG NEXT_PUBLIC_MEILI_SEARCH_KEY

ENV SKIP_ENV_VALIDATION=${SKIP_ENV_VALIDATION}
ENV NODE_OPTIONS="--max-old-space-size=${NODE_MAX_OLD_SPACE_SIZE}"
ENV NEXT_PUBLIC_SERVER_URL=${NEXT_PUBLIC_SERVER_URL}
ENV NEXT_PUBLIC_SITE_NAME=${NEXT_PUBLIC_SITE_NAME}
ENV NEXT_PUBLIC_CHATWOOT_WEBSITE_TOKEN=${NEXT_PUBLIC_CHATWOOT_WEBSITE_TOKEN}
ENV NEXT_PUBLIC_CHATWOOT_BASE_URL=${NEXT_PUBLIC_CHATWOOT_BASE_URL}
ENV NEXT_PUBLIC_NOVU_APPLICATION_IDENTIFIER=${NEXT_PUBLIC_NOVU_APPLICATION_IDENTIFIER}
ENV NEXT_PUBLIC_EMAIL_CONTACT=${NEXT_PUBLIC_EMAIL_CONTACT}
ENV NEXT_PUBLIC_POSTHOG_KEY=${NEXT_PUBLIC_POSTHOG_KEY}
ENV NEXT_PUBLIC_POSTHOG_HOST=${NEXT_PUBLIC_POSTHOG_HOST}
ENV NEXT_PUBLIC_MEILI_HOST=${NEXT_PUBLIC_MEILI_HOST}
ENV NEXT_PUBLIC_MEILI_SEARCH_KEY=${NEXT_PUBLIC_MEILI_SEARCH_KEY}

RUN pnpm run build

# Production runner image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs && \
  adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public

RUN mkdir .next && chown nextjs:nodejs .next

# Automatically leverage output traces to reduce image size
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Exec form so SIGTERM reaches Node directly for graceful Swarm rolling updates
CMD ["node", "server.js"]
