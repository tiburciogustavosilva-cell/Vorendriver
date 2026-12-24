# Uma imagem só: a API serve também o front-end já compilado (mesma origem, sem CORS)
FROM --platform=$BUILDPLATFORM node:22-alpine AS web
WORKDIR /web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
# --chown: a cópia mantém as permissões do disco de origem, que podem barrar o usuário node
COPY --chown=node:node server/ ./
# A API usa os cálculos da meta de web/src/lib (import relativo em goalData.js)
COPY --chown=node:node web/package.json /app/web/
COPY --chown=node:node web/src/lib /app/web/src/lib
COPY --chown=node:node --from=web /web/dist ./public
USER node
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s CMD wget -qO /dev/null http://127.0.0.1:3001/api/health || exit 1
# Aplica o schema (pode rodar várias vezes) e só sobe a API se der certo
CMD ["sh", "-c", "node scripts/migrate.js && exec node src/index.js"]
