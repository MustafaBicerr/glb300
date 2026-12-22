# CyberSafe Seniors: build the site, then run one small Node server
# (site + JSON API + SQLite). Node 22.13+ has the built-in node:sqlite.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx vite build

FROM node:22-alpine
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data DIST_DIR=/app/dist CONTENT_DIR=/app/content TRUST_PROXY=1
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY server ./server
COPY content ./content
COPY package.json ./
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.mjs"]
