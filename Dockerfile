# Planium in one container: docker build -t planium . && docker run -p 30270:8080 -v planium:/data planium
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
COPY vendor vendor
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data WEB_DIST=/app/dist
WORKDIR /app
COPY --from=build /src/dist dist
COPY --from=build /src/dist-server/index.mjs index.mjs
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "index.mjs"]
