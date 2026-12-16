FROM node:20-alpine

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY --chown=node:node auth.js server.js seed.js store.js ./
COPY --chown=node:node data ./data
COPY --chown=node:node public ./public

USER node

EXPOSE 3000

CMD ["npm", "start"]
