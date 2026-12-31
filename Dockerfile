# Playwright test runner, used by docker-compose.yml.
# Keep this version the same as @playwright/test in package-lock.json:
# the browsers in the image only work with the matching Playwright version.
FROM mcr.microsoft.com/playwright:v1.58.2-noble

WORKDIR /app

# Browsers are already in the image
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY playwright.config.ts ./
COPY tests/ ./tests/

# Write the HTML report without trying to open it in a browser
ENV PLAYWRIGHT_HTML_OPEN=never

CMD ["npx", "playwright", "test", "--reporter=html,line"]
