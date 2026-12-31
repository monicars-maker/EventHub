# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
EventHub is a full-stack event ticket booking platform built for QA training. Users register/log in, browse events, book tickets, manage bookings, and create their own events. Each user operates in an isolated sandbox: all event/booking queries are scoped by the JWT user id.

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript + JSX, Tailwind, React Query v5, axios — port 3000
- **Backend**: Express 4, Prisma 5, MySQL 8, express-validator, JWT (7-day) + bcryptjs, Swagger — port 3001 (docs at `/api/docs`)
- **Tests**: Playwright E2E, Chromium only, JavaScript specs in `tests/`

## Commands
Run from the repo root unless noted.

```bash
npm run setup        # npm install in backend/ and frontend/ (root has its own deps for Playwright)
npm run db:push      # push Prisma schema to DB (non-interactive)
npm run migrate      # prisma migrate dev (interactive)
npm run seed         # seed 10 static events
npm run dev          # backend (nodemon) + frontend (next dev) via concurrently
npm run build        # next build (frontend only)
npm run lint         # next lint (frontend only; backend has no linter)

npm test                                                   # all Playwright tests
npx playwright test tests/<file>.spec.js --reporter=line   # single file
npx playwright test -g "<test title>"                      # single test by name
npm run test:ui / npm run test:report

docker compose up --build --exit-code-from tests            # all tests against this repo's app; needs only Docker
```

Config: `backend/.env` (`DATABASE_URL`, `PORT`, `CORS_ORIGIN`, `JWT_SECRET`, `SHOW_EXPLORE_LINKS` feature flag served at `/api/config`; see `.env.example`) and `frontend/.env.local` (`NEXT_PUBLIC_API_URL=http://localhost:3001/api`).

**Playwright `baseURL` points at the hosted deployment (`https://eventhub.rahulshettyacademy.com`), not localhost.** Tests run against production by default; set `BASE_URL=http://localhost:3000` to test a local stack, as CI does. `fullyParallel: false`, `retries: 0`.

**Docker** (`docker-compose.yml`): `credentials` (random test password and JWT secret per machine), `db` (in-memory MySQL), `backend`, `frontend` and `tests`. No ports are published. When upgrading `@playwright/test`, update the image tag in the root `Dockerfile` to the same version. `NEXT_PUBLIC_API_URL` is fixed when the frontend image is built.

## Architecture

### Backend (`backend/`)
`server.js` (DB connect, shutdown) → `app.js` (CORS, Swagger, routers, 404, `errorHandler` last).
Layering: **routes → controllers → services → repositories → Prisma**.
- **Routes** carry the full Swagger JSDoc for each endpoint (Swagger spec is generated from these comments) — update the JSDoc when changing an endpoint. `events` and `bookings` routers apply `authMiddleware` to every route; `auth` routes are public except `/me`.
- **Controllers** are thin; they pass `req.user.id` into services.
- **Services** hold all business rules and ownership checks, throwing domain errors from `src/utils/errors.js` (`NotFoundError`, `ForbiddenError`, `InsufficientSeatsError`, `ValidationError`); `middleware/errorHandler.js` maps these to HTTP statuses. Don't build error responses in controllers.
- **Repositories** are pure Prisma access. Seat decrement/restore happens transactionally in the booking flow.
- Responses use `{ success, data | error }`; list endpoints return `{ data, pagination: { total, page, limit, totalPages } }`.
- Schema: `User`, `Event` (`isStatic`, nullable `userId`), `Booking` (`bookingRef` unique) — all cascade on delete. CI fails if `schema.prisma` isn't `npx prisma format`-ed.

### Frontend (`frontend/`)
- Pages in `app/` call React Query hooks in `lib/hooks/` (`useEvents`, `useBookings`, `useAuth`), which call the axios wrappers in `lib/api/*Api.js`.
- `lib/api/client.js` is the axios instance: attaches `eventhub_token` from `localStorage` and clears it on 401. Auth state lives in `useAuth.tsx`; protected pages use `components/auth/AuthGuard.tsx`.
- **Duplicate API layer:** `lib/api/client.ts`, `events.ts`, `bookings.ts`, `index.ts` are a parallel fetch-based implementation. The hooks use the `.js` files; only `app/bookings/page.tsx` imports `bookings.ts`. Both `client.js` and `client.ts` export `BASE_URL`. Check which one an import resolves to before editing either.
- Interactive elements carry `data-testid` (and `id`) attributes used by the Playwright tests — preserve them when editing UI.

## Key Business Rules (enforced in backend services)
- Max 6 user-created events per user (`MAX_USER_DYNAMIC_EVENTS`, FIFO pruning of the oldest on overflow)
- Max 9 bookings per user (`MAX_USER_BOOKINGS`, FIFO: prunes oldest booking, preferring a different event)
- Booking ref format `<first letter of event title, uppercased>-XXXXXX` (the README's `EVT-XXXXXX` is outdated)
- Seats decrease on booking and are restored on cancellation
- Refund eligibility is client-side only: 1 ticket = eligible, >1 = not eligible
- Accessing another user's booking/event → `ForbiddenError` ("Access Denied" in the UI)
- Static (seeded) events cannot be edited or deleted

## Testing Conventions
- Specs live in `tests/<feature-name>.spec.js`
- Follow the `playwright-best-practices` skill (`.claude/skills/playwright-best-practices/SKILL.md`)
- Locator priority: `data-testid` > role > label/placeholder > id > CSS class
- No `page.waitForTimeout()`; use web-first assertions (`expect(...).toBeVisible()`)
- Each test is self-contained (login → action → assert), with step comments
- Test account: read from `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` (`.env` locally, generated per run in CI); never hardcode it

## Project Skills (`.claude/skills/`)
- `eventhub-domain`: domain reference, split into `api-reference.md`, `business-rules.md`, `ui-selectors.md`, `user-flows.md`. Read the relevant file before writing tests or changing behavior.
- `playwright-best-practices`: test coding standards
- User-invoked agents: `/generate-tests <feature>`, `/review-tests <file>`, `/create-scenarios <area>`, `/test-strategy <scenarios>`. Outputs of the scenario/strategy agents live in `docs/test-scenarios.md` and `docs/test-strategy.md`.

## CI (`.github/workflows/`)
- `ci.yml` (PRs to main): backend `node --check`, `prisma validate`/`format` check/`generate`; a schema-drift check against the production DB over SSH; frontend type-check + build
- `playwright.yml` (push and PRs to main): starts MySQL, backend and frontend from this repo, runs Playwright against them (`BASE_URL=http://localhost:3000`) and uploads the HTML report, even when tests fail
- `deploy.yml` (manual only): reuses `ci.yml` as a gate, then deploys to production

## Code Style
- Backend: CommonJS JavaScript with JSDoc
- Frontend: mixed TSX/JSX, React hooks, Tailwind utility classes
- Tests: JavaScript with `@playwright/test`
