# EventHub API, used by docker-compose.yml to run the Playwright tests.
# Same Node version as .github/workflows/playwright.yml.
FROM node:21.7.1-bookworm-slim

# Prisma's query engine needs OpenSSL
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY prisma/ ./prisma/
RUN npx prisma generate

COPY app.js server.js ./
COPY src/ ./src/

USER node
EXPOSE 3001

# docker-compose.yml applies migrations, seeds the database and starts the API
CMD ["node", "server.js"]
