# Stage 1: Build optimized Vite frontend bundle
FROM node:22-alpine AS client-builder
WORKDIR /app

ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

# Stage 2: Production Node.js API + compiled SPA container
FROM node:22-alpine AS production
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5001
ENV SEED_DEMO_DATA=false
ENV SERVE_CLIENT_DIST=true

COPY server/package.json server/package-lock.json ./server/
RUN npm --prefix server ci --omit=dev

COPY server/src ./server/src
COPY server/scripts ./server/scripts
COPY --from=client-builder /app/dist ./dist

RUN addgroup -S eventify && adduser -S eventify -G eventify \
  && mkdir -p /app/server/backups && chown -R eventify:eventify /app
USER eventify

EXPOSE 5001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5001) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/src/server.js"]
