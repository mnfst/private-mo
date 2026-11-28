FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY web/package.json web/
COPY server/package.json server/
RUN pnpm install --frozen-lockfile
COPY web web
COPY server server
RUN pnpm build
RUN pnpm --filter server --prod deploy --legacy /out

FROM node:22-alpine
WORKDIR /app
COPY --from=build /out ./server
COPY --from=build /app/web/dist ./web/dist
ENV NODE_ENV=production PORT=3001 WEB_DIST=/app/web/dist
EXPOSE 3001
CMD ["node", "server/dist/main.js"]
