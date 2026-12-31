# EventHub web app, used by docker-compose.yml to run the Playwright tests.
# Same Node version as .github/workflows/playwright.yml.
FROM node:21.7.1-bookworm-slim

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Next.js writes this URL into the browser code at build time
ARG NEXT_PUBLIC_API_URL=http://localhost:3001/api
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN npm run build && chown -R node:node .next

USER node
EXPOSE 3000
CMD ["npm", "start"]
