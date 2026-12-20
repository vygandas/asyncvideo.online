FROM node:22-bookworm-slim AS workspace
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@10.33.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/api-client/package.json packages/api-client/
COPY packages/ui/package.json packages/ui/
COPY .railway/package.json .railway/
COPY packages/core/package.json packages/core/

FROM workspace AS build
RUN pnpm install --frozen-lockfile --filter @asyncvideo/web... --filter asyncvideo
COPY apps/web apps/web
COPY packages packages
RUN pnpm --filter @asyncvideo/web build

FROM workspace AS server
RUN pnpm install --frozen-lockfile --filter @asyncvideo/api... --filter @asyncvideo/worker... --filter asyncvideo
COPY apps/api/src apps/api/src
COPY apps/worker/src apps/worker/src
COPY packages/core/src packages/core/src
COPY packages/contracts/src packages/contracts/src

FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
    && rm -rf /var/lib/apt/lists/* && mkdir /data && chown node:node /data
COPY --from=server /app /app
COPY --from=build /app/apps/web/out ./apps/web/out
COPY LICENSE ./
ARG SOURCE_URL=""
ENV SOURCE_URL=$SOURCE_URL NODE_ENV=production DATA_DIR=/data
USER node
EXPOSE 3080
CMD ["node","--import","tsx","apps/api/src/main.ts"]
