# The digest keeps the base, and so every cached layer above it, fixed until Dependabot proposes a new one.
FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS dependencies
WORKDIR /app
RUN npm install -g pnpm@12.29.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY domain/package.json domain/
COPY x/package.json x/
COPY server/package.json server/
COPY web/package.json web/
COPY extension/package.json extension/
COPY ui/package.json ui/
COPY uikit/package.json uikit/
COPY preview/package.json preview/

FROM dependencies AS build
RUN --mount=type=cache,id=tide-pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile --store-dir /pnpm/store
COPY . .
# The image ships the server and the web app; the extension and the kit site are built elsewhere.
RUN pnpm exec tsc -b && pnpm --filter @envoyos/tide-web build

FROM dependencies AS production
RUN --mount=type=cache,id=tide-pnpm-store,target=/pnpm/store \
  pnpm --filter 'tide...' install --prod --frozen-lockfile --store-dir /pnpm/store

FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214
# The server needs only node. A package manager in a running app is only a tool for an attacker.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx
WORKDIR /app
LABEL org.opencontainers.image.licenses="Apache-2.0"
COPY LICENSE ./
COPY --from=production /app/ ./
COPY --from=build /app/dist dist/
COPY --from=build /app/domain/dist domain/dist/
COPY --from=build /app/x/dist x/dist/
COPY --from=build /app/server/dist server/dist/
COPY server/assets server/assets/
COPY server/drizzle server/drizzle/
COPY skills skills/
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4100
USER node
EXPOSE 4100
# Liveness only. Core reads readiness from the probe file the runtime writes (ENVOYOS_PROBE_FILE).
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/health/live').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "dist/server/Main.js"]
