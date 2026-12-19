FROM node:24-bookworm-slim AS api
WORKDIR /studio
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
USER node
CMD ["node","api/server.mjs"]
FROM api AS web
USER root
ENV API_ORIGIN=http://api:4400 NEXT_TELEMETRY_DISABLED=1
RUN npm run build && chown -R node:node .next
USER node
CMD ["npm","start"]
