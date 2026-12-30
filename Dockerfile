FROM nginx:1.27-alpine AS web
FROM node:24-bookworm-slim AS base
WORKDIR /app
RUN corepack enable

FROM base AS app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY src ./src
COPY public ./public
COPY scripts ./scripts
COPY index.html tsconfig.json vite.config.ts ./
ARG VITE_LEADERBOARD_API
RUN pnpm build

FROM base AS leaderboard
WORKDIR /app/leaderboard
COPY leaderboard/package.json leaderboard/pnpm-lock.yaml leaderboard/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY --from=web /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY leaderboard/*.ts leaderboard/*.mjs leaderboard/tsconfig.json ./
COPY leaderboard/migrations ./migrations
COPY scripts/leaderboard-types.mjs /app/scripts/
COPY src/game/board.ts src/game/deduce.ts src/game/generate.ts src/game/search.ts /app/src/game/
COPY src/brand.ts /app/src/
COPY src/leaderboard/rules.ts /app/src/leaderboard/
ENV PATH="/app/leaderboard/node_modules/.bin:${PATH}"
# Only the local simulator uses this UUID. The preview starts empty.
ENV GLOW_BALANCE_D1_ID=00000000-0000-4000-8000-000000004192
RUN pnpm typecheck && pnpm test && pnpm build
CMD ["sh","-ec","cf d1 migrations apply \"$GLOW_BALANCE_D1_ID\" --local && exec cf dev -- --host 0.0.0.0 --port 8787"]

FROM web AS runtime
COPY --from=app /app/dist/client /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
