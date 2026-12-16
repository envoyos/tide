FROM node:26.15.0-bookworm-slim AS dependencies
WORKDIR /app
RUN npm install -g pnpm@12.29.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches patches/
COPY domain/package.json domain/
COPY x/package.json x/
COPY server/package.json server/
COPY web/package.json web/
COPY extension/package.json extension/
COPY ui/package.json ui/
COPY uikit/package.json uikit/

FROM dependencies AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM dependencies AS production
RUN pnpm --filter 'tide...' install --prod --frozen-lockfile

FROM node:26.15.0-bookworm-slim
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
ENV HOST=0.0.0.0 PORT=4100
USER node
EXPOSE 4100
CMD ["node", "dist/server/Main.js"]
