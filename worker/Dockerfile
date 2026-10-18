# syntax=docker/dockerfile:1
# Reminders worker. Build from the repo root:
#   docker build -f worker/Dockerfile -t sa3teen-gad-worker .

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# The cache mount keeps downloaded packages across builds and failed attempts.
RUN --mount=type=cache,target=/root/.npm \
    npm ci --ignore-scripts --no-audit --no-fund --fetch-retries=5 --fetch-retry-maxtimeout=120000
COPY tsconfig.json ./
COPY src ./src
COPY worker ./worker
RUN npm run worker:build

# The runtime image only carries the bundle plus bull-board's static UI.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    SERVICE_NAME=worker \
    PORT=8080
COPY --from=build /app/dist/worker ./
COPY --from=build /app/node_modules/@bull-board/ui ./node_modules/@bull-board/ui
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "--enable-source-maps", "index.js"]
