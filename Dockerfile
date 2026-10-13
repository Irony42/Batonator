# syntax=docker/dockerfile:1
# Local image: builds the web app, then runs the API with Node's built-in TypeScript support
# (no compile step) and SQLite (node:sqlite, no native module).

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/domain/package.json packages/domain/
COPY packages/api/package.json packages/api/
COPY packages/web/package.json packages/web/
COPY packages/worker/package.json packages/worker/
RUN npm ci --no-audit --no-fund
COPY tsconfig.base.json ./
COPY packages ./packages
RUN npm run build -w @batonator/web

FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    HOST=0.0.0.0 \
    PORT=8080 \
    DATABASE_PATH=/data/batonator.sqlite \
    BACKUP_DIR=/backups \
    WEB_DIST=/app/packages/web/dist
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/domain/package.json packages/domain/
COPY packages/api/package.json packages/api/
COPY packages/web/package.json packages/web/
COPY packages/worker/package.json packages/worker/
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY packages/domain/src packages/domain/src
COPY packages/api/src packages/api/src
COPY --from=build /app/packages/web/dist packages/web/dist
RUN mkdir -p /data /backups && chown node:node /data /backups
USER node
VOLUME ["/data"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1
CMD ["node", "packages/api/src/server.ts"]
