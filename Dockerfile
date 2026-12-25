FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3100 HUNAR_HOST=0.0.0.0 HUNAR_STORAGE_DIR=/var/data
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && mkdir -p /var/data && chown node:node /var/data
COPY server.js market.js auth.js database.js catalog.js chat.js payme.js ./
COPY public/ ./public/
USER node
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
