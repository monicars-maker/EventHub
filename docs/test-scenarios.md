# EventHub — Test Scenarios

Generated: 2026-03-06 · Revised: 2026-12-22 (bookings) · Extended: 2026-12-31 (whole application)
Scope: authentication, event browsing, booking, booking management, event management, admin bookings, navigation and platform behaviour

IDs TC-001…TC-516 keep their meaning because `docs/test-strategy.md` and the specs in `tests/` reference them. New scenarios use the next free numbers in each range.

These scenarios are AI-generated from code and documentation and should be reviewed by the team before use. Run security, concurrency and data-changing scenarios on a local stack, not the hosted site.

## Coverage

201 scenarios: 50 P0, 77 P1, 60 P2, 14 P3.

| Area | Happy | Rules | Security | Negative | Edge | UI | Total |
|---|---|---|---|---|---|---|---|
| Booking management (existing) | 10 | 14 | 12 | 17 | 17 | 17 | **87** |
| Authentication & session | 4 | 1 | 7 | 8 | 4 | 5 | **29** |
| Browse & filter events | 4 | 2 | 4 | 3 | 6 | 5 | **24** |
| Booking form | 1 | 2 | 2 | 3 | 6 | 0 | **14** |
| Admin: manage events | 3 | 6 | 3 | 7 | 9 | 3 | **31** |
| Admin: manage bookings | 2 | 0 | 0 | 0 | 0 | 3 | **5** |
| Home, navigation & platform | 3 | 0 | 2 | 2 | 0 | 4 | **11** |
| **Total** | 27 | 25 | 30 | 40 | 42 | 37 | **201** |

---

## Suspected Defects Found While Reviewing the Code

These were found by reading the code, not by running it. The scenarios listed should confirm or rule out each one.

| # | Suspected defect | Where | Scenarios |
|---|---|---|---|
| D1 | **Ruled out by code review (2026-12-31): "Clear all bookings" was thought to send no JWT.** `lib/api/bookings.ts` imports `./client`. Next.js resolves `.js` before `.ts`, so it gets the axios `client.js`, which does attach the token. TC-004 should pass; confirm with a run. The duplicate `client.ts` is still a maintenance risk. | `frontend/lib/api/client.js`, `client.ts` | TC-004, TC-406 |
| D2 | **Clear-all failures are silent.** `handleClearAll` has `try/finally` with no `catch`, so the error is unhandled, no toast is shown and the list isn't refreshed. | `frontend/app/bookings/page.tsx` | TC-309 |
| D3 | **The same-event FIFO fallback changes the shared seat count.** `decrementSeats` updates the event row itself. For a static (seeded) event, that lowers the seat count every user sees, which breaks sandbox isolation. | `bookingService.createBooking` | TC-208 |
| D4 | **Phone validation counts characters, not digits.** `isLength({min:10})` plus the regex `[0-9+\-\s()]` accepts values like `----------` or `(((   )))+`. | `bookingValidator.js` | TC-409 |
| D5 | **Clear all doesn't refresh event seat counts.** It only refetches bookings. Unlike cancel, it doesn't invalidate the `['events']` query, so seat counts shown on event pages can be stale. | `frontend/app/bookings/page.tsx` | TC-513 |
| D6 | **A non-numeric booking ID likely returns 500.** `Number('abc')` gives `NaN`, which reaches Prisma, and the error handler doesn't map that error to 400 or 404. | `bookingRepository.findByIdOnly` | TC-310 |
| D7 | **Failed 10th booking still deletes the oldest one.** `createBooking` prunes before checking that the event exists and has seats, so a rejected request loses data. | `bookingService.createBooking` | TC-328 |
| D8 | **Failed 7th event still deletes the oldest one, with its bookings.** Pruning happens before the insert. The form warning also doesn't mention that bookings are deleted. | `eventService.createEvent` | TC-115, TC-331 |
| D9 | **Changing Total Seats doesn't change availability.** `updateEvent` never updates `availableSeats`, so 10 → 100 seats shows 10 / 100. | `eventService.updateEvent` | TC-118 |
| D10 | **An event image can't be removed.** The form sends `undefined` for an empty URL, so the update skips it. | `EventForm.jsx` | TC-436 |
| D11 | **`/events?page=2` goes back to page 1.** The search effect runs on mount and deletes `page`. | `EventFilters.jsx` | TC-424 |
| D12 | **Any `/auth/me` failure logs the user out,** including a 500 or a timeout. | `useAuth.tsx` | TC-339 |
| D13 | **Password policy is enforced only in the UI.** The API accepts 6 characters with no complexity. | `authRoutes.js` | TC-221, TC-417 |
| D14 | **Non-string credentials likely return 500.** A numeric password passes validation. *Isolated check: bcryptjs throws.* | `authRoutes.js` | TC-323 |
| D15 | **Malformed JSON returns 500.** *Isolated check: confirmed with the real `errorHandler`.* | `errorHandler.js` | TC-334 |
| D16 | **Query parameters aren't validated.** Negative or huge `page`/`limit`, arrays and objects reach Prisma. *Isolated check: `qs` produces the objects.* | `eventRepository`, `bookingRepository` | TC-227, TC-423 |
| D17 | **Past events are listed as "Upcoming" and can be booked.** All seeded events are now in the past. Past events also can't be edited without changing the date. | `bookingService`, `eventRepository` | TC-123, TC-438 |
| D18 | **Values the database can't store pass validation and likely return 500.** *Isolated check: the validator accepts `2099-W01-1`, which JavaScript can't parse.* | `eventValidator.js` | TC-333 |
| D19 | **Prices are formatted inconsistently and rounded.** *Isolated check: 150000 shows as $1,50,000 on cards and $150,000 elsewhere; 99.5 shows as $100.* | EventCard.jsx and other `fmt_price` helpers | TC-432, TC-526 |
| D20 | **Total Seats of `1e2` or `1.5` is saved as 1.** Validation uses `Number()`, saving uses `parseInt()`. | `EventForm.jsx` | TC-434 |
| D21 | **Load failures are hidden.** Admin events shows "No events yet" and the home page shows a blank section. | `admin/events/page.tsx`, `app/page.tsx` | TC-338, TC-534 |
| D22 | **Home is always highlighted in the mobile menu.** | `Navbar.jsx` | TC-533 |
| D23 | **Image URLs that can't be displayed are accepted.** *Isolated check: `http://`, `ftp://` and URLs with no scheme all pass.* | `eventValidator.js`, `next.config.js` | TC-437 |
| D24 | **Deleting an event that is being edited leaves it in the form.** | `admin/events/page.tsx` | TC-440 |
| D25 | **Some labels aren't linked to their inputs** (register page, event Description). | `register/page.tsx`, `EventForm.jsx` | TC-536 |
| D26 | **Limits can be bypassed by parallel requests.** Counting, checking and inserting aren't in one transaction. | `bookingService`, `eventService` | TC-430, TC-439 |

### Documentation mismatches

The scenarios follow the code where these disagree. Someone should decide which is right.

| Topic | Documentation says | Code does |
|---|---|---|
| Invalid login | 401 "Invalid credentials" (api-reference.md) | 400 "Invalid email or password". Changing it to 401 would make `client.js` reload `/login` and hide the error message |
| Duplicate email | 409 (api-reference.md) | 400 "Email already registered" |
| Another user's event | 403 (CLAUDE.md) | 404 |
| Seed data | 10 static events (CLAUDE.md, user-flows.md) | 3 static events |
| Static event seats | Fixed (business-rules.md §6) | Computed per user, same as own events |
| Event cities | Fixed list of 5 (eventhub-domain SKILL.md) | Free text; the filter offers 6 cities |

---

## Happy Path

### TC-001: View bookings list with existing bookings
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User is logged in and has at least one booking
**Steps**:
1. Navigate to `/bookings`
2. Look at the rendered `[data-testid="booking-card"]` elements
**Expected Results**: Each card shows the booking ref (`.booking-ref`), a "confirmed" status badge, the booking ID `#<id>` (`[data-testid="booking-id"]`), event title, event date, ticket count, city, booked-on date, total price, a "View Details" button and a "Cancel Booking" button (`[data-testid="cancel-booking-btn"]`)
**Business Rule**: Flow 4 (Manage Bookings)
**Suggested Layer**: E2E

---

### TC-002: View single booking detail page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User is logged in and has at least one booking
**Steps**:
1. Navigate to `/bookings`
2. Click "View Details" on any booking card
3. Look at the booking detail page at `/bookings/:id`
**Expected Results**: The page shows event details (title, category, date, venue, city), customer details (name, email, phone), the payment summary (tickets, price per ticket, total paid), the booking ref in the breadcrumb and header, "Booked on", "Booking ID #<id>" and a `[data-testid="check-refund-btn"]` button labelled "Check eligibility for refund?"
**Business Rule**: Booking model fields; Flow 4
**Suggested Layer**: E2E

---

### TC-003: Cancel a single booking from the detail page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User is logged in and has at least one booking
**Steps**:
1. Navigate to `/bookings/:id`
2. Click "Cancel Booking"
3. Confirm the dialog by clicking "Yes, cancel it"
**Expected Results**: The toast "Booking cancelled successfully" appears, the user is redirected to `/bookings`, and the cancelled booking is no longer listed. `DELETE /api/bookings/:id` returns 200 with `{ success: true, message: "Booking cancelled" }`
**Business Rule**: Cancellation deletes the booking record, which frees its seats (computed per user)
**Suggested Layer**: E2E

---

### TC-004: Clear all bookings from the bookings list page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User is logged in and has at least two bookings
**Steps**:
1. Navigate to `/bookings`
2. Click the "Clear all bookings" link
3. Accept the native browser `confirm()` dialog ("Clear all your bookings? This cannot be undone."), e.g. with `page.once('dialog', d => d.accept())`
**Expected Results**: All bookings are removed and the page shows the empty state "No bookings yet" with a "Browse Events" button. The network request `DELETE /api/bookings` carries `Authorization: Bearer <token>` and returns 200
**Business Rule**: Rule 4: "Clear All Bookings" removes all of the user's bookings at once
**Suggested Layer**: E2E
**Note**: Previously expected to fail because of D1, which has since been ruled out. This should pass.

---

### TC-005: Navigate back to bookings list from detail page
**Category**: Happy Path
**Priority**: P2
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click "← Back to My Bookings" at the bottom of the page
2. Separately, click the "My Bookings" breadcrumb link
**Expected Results**: Both take the user to `/bookings`
**Business Rule**: UI navigation flow
**Suggested Layer**: E2E

---

### TC-006: Navigate to bookings via "View My Bookings" after completing a booking
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User has just completed a booking and the confirmation card is shown
**Steps**:
1. On the confirmation card, click "View My Bookings"
2. Look at the bookings page
**Expected Results**: The user lands on `/bookings`, and the new booking is the **first** card, with the same ref shown on the confirmation card
**Business Rule**: Flow 3 → Flow 4 navigation; list sorted by `createdAt desc`
**Suggested Layer**: E2E

---

### TC-007: Lookup booking by reference via API
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User is authenticated and has a booking with a known `bookingRef`
**Steps**:
1. Send `GET /api/bookings/ref/:ref` with a valid JWT and the user's own booking ref
**Expected Results**: 200 with `{ success: true, data }`, where `data` includes the nested `event` object
**Business Rule**: `GET /api/bookings/ref/:ref` endpoint
**Suggested Layer**: API

---

### TC-008: Cancel a booking from the list card (stays on list)
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User has at least two bookings
**Steps**:
1. Navigate to `/bookings` and note the number of cards
2. Click `[data-testid="cancel-booking-btn"]` on one card
3. Click "Yes, cancel it" in the dialog
**Expected Results**: The toast "Booking cancelled successfully" appears, the dialog closes, the user **stays on `/bookings`** (no redirect), and the cancelled card disappears, leaving one fewer card
**Business Rule**: `BookingCard.handleCancel`: `onSuccess` shows the toast and closes the dialog; `useCancelBooking` invalidates `['bookings']`
**Suggested Layer**: E2E

---

### TC-009: Clear all bookings via API
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User is authenticated and has N ≥ 2 bookings
**Steps**:
1. Send `DELETE /api/bookings` with a valid JWT
2. Send `GET /api/bookings`
**Expected Results**: Step 1 returns 200 with `{ success: true, message: "N booking(s) cleared" }`. Step 2 returns `data: []` and `pagination.total = 0`
**Business Rule**: `bookingService.clearAllBookings` → `deleteAllForUser`
**Suggested Layer**: API

---

### TC-010: Bookings list is ordered newest first
**Category**: Happy Path
**Priority**: P2
**Preconditions**: User has no bookings
**Steps**:
1. Create bookings for event A, then B, then C, in that order
2. Send `GET /api/bookings` (or open `/bookings`)
**Expected Results**: The order is C, B, A
**Business Rule**: `bookingRepository.findAll` sorts by `createdAt desc`
**Suggested Layer**: API

---

### TC-011: Register a new account and land on Home logged in
**Category**: Happy Path
**Priority**: P0
**Preconditions**: Unique unused email
**Steps**:
1. Go to `/register`
2. Enter the email, a password meeting all four rules, and the same confirm password
3. Click "Create Account"
**Expected Results**: User is redirected to `/`, the navbar shows the email, `eventhub_token` is in localStorage, and the API returned 201 with `token` and `user: { id, email }`
**Business Rule**: Flow 1; `authService.register`
**Suggested Layer**: E2E

---

### TC-012: Log in with valid credentials
**Category**: Happy Path
**Priority**: P0
**Preconditions**: Registered account
**Steps**:
1. Go to `/login`
2. Enter email and password
3. Click "Sign In"
**Expected Results**: User is redirected to `/`, the navbar shows the email and a token is stored. API returns 200
**Business Rule**: Flow 1; `authService.login`
**Suggested Layer**: E2E

---

### TC-013: Log out ends the browser session
**Category**: Happy Path
**Priority**: P0
**Preconditions**: Logged in
**Steps**:
1. Click Logout (`[data-testid="logout-btn"]`)
2. Navigate to `/bookings`
**Expected Results**: User goes to `/login`, the token is removed from localStorage, and `/bookings` redirects back to `/login`
**Business Rule**: `useAuth.logout`; `AuthGuard`
**Suggested Layer**: E2E

---

### TC-014: Session survives a page reload
**Category**: Happy Path
**Priority**: P1
**Preconditions**: Logged in
**Steps**:
1. Reload `/events`
**Expected Results**: User stays logged in and the events page is shown; `GET /api/auth/me` returns 200
**Business Rule**: `AuthProvider` validates the stored token on mount
**Suggested Layer**: E2E

---

### TC-015: Browse the events list
**Category**: Happy Path
**Priority**: P0
**Preconditions**: Logged in; database seeded
**Steps**:
1. Navigate to `/events`
**Expected Results**: Each `[data-testid="event-card"]` shows title, category, date, venue and city, price, seat status and "Book Now". Static events are marked "Featured"
**Business Rule**: Flow 2; `EventCard`
**Suggested Layer**: E2E

---

### TC-016: Search events by title, venue and description
**Category**: Happy Path
**Priority**: P1
**Preconditions**: Events with distinct words in title, venue and description
**Steps**:
1. Search for a word found only in one event's title
2. Repeat for a venue word and a description word
**Expected Results**: Only the matching event is listed each time and the URL contains `search=<term>`
**Business Rule**: Flow 2; `eventRepository.findAll` searches title, description and venue
**Suggested Layer**: API / E2E

---

### TC-017: Filter events by category and by city
**Category**: Happy Path
**Priority**: P1
**Preconditions**: Events in at least two categories and two cities
**Steps**:
1. Select "Concert"
2. Clear, then select "Delhi"
**Expected Results**: Only events in that category, then only events in that city, are listed. The URL shows `category` or `city`
**Business Rule**: Flow 2
**Suggested Layer**: API / E2E

---

### TC-018: Combine search, category and city, then clear
**Category**: Happy Path
**Priority**: P1
**Preconditions**: As TC-017
**Steps**:
1. Apply all three filters
2. Click "Clear filters"
**Expected Results**: Results match all filters together (AND). After clearing, all events return, the inputs are empty and the button disappears
**Business Rule**: `EventFilters.clearAll`
**Suggested Layer**: E2E

---

### TC-019: Book an event through the UI
**Category**: Happy Path
**Priority**: P0
**Preconditions**: Logged in; fewer than 9 bookings; event with seats available
**Steps**:
1. Click "Book Now" on a card
2. Fill in Full Name, Email and Phone
3. Click "Confirm Booking"
**Expected Results**: The card "Booking Confirmed! 🎉" shows the ref, customer, ticket count and total. API returns 201
**Business Rule**: Flow 3
**Suggested Layer**: E2E

---

### TC-020: Create an event
**Category**: Happy Path
**Priority**: P0
**Preconditions**: Logged in; fewer than 6 own events
**Steps**:
1. Go to `/admin/events`
2. Fill in all required fields with a future date
3. Click "+ Add Event"
**Expected Results**: Toast "Event created!", the form resets, and the event appears in the table and on `/events` with `availableSeats = totalSeats`
**Business Rule**: Flow 5; `eventService.createEvent`
**Suggested Layer**: E2E

---

### TC-021: Edit an existing event
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User owns an event
**Steps**:
1. Click Edit on its row
2. Change title and price
3. Click "💾 Update Event"
**Expected Results**: The form is pre-filled, toast "Event updated!" appears, the row shows new values and the form returns to "+ New Event"
**Business Rule**: Flow 5; `eventService.updateEvent`
**Suggested Layer**: E2E

---

### TC-022: Delete an event
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User owns an event
**Steps**:
1. Click Delete
2. Click "Delete event" in the dialog
**Expected Results**: Toast "Event deleted", the row disappears and stays gone after reload; `GET /api/events/:id` returns 404
**Business Rule**: Flow 5; `eventService.deleteEvent`
**Suggested Layer**: E2E

---

### TC-023: View booking details in the admin modal
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User has a booking
**Steps**:
1. Go to `/admin/bookings`
2. Click View
**Expected Results**: A modal titled "Booking — {ref}" shows status, event, customer, tickets, total and booked-on date
**Business Rule**: `BookingModal`
**Suggested Layer**: E2E / Component

---

### TC-024: Cancel a booking from the admin table
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User has a booking
**Steps**:
1. Click Cancel on its row
2. Click "Yes, cancel it"
**Expected Results**: Toast "Booking cancelled", the row disappears and the total drops by 1
**Business Rule**: `AdminBookingsPage.confirmCancel`
**Suggested Layer**: E2E

---

### TC-025: Navigate with the navbar and Admin menu
**Category**: Happy Path
**Priority**: P2
**Preconditions**: Logged in on desktop
**Steps**:
1. Click Home, Events and My Bookings
2. Open Admin and click Manage Events, then Manage Bookings
**Expected Results**: Each link opens the right page, the active item is highlighted and the menu closes after selection
**Business Rule**: `Navbar`
**Suggested Layer**: E2E

---

### TC-026: Home page shows up to 6 events and links to the list
**Category**: Happy Path
**Priority**: P2
**Preconditions**: Logged in; seeded
**Steps**:
1. Open `/`
2. Click "Browse Events →", go back, click "View all →", go back, click "Explore All Events"
**Expected Results**: At most 6 cards are shown and all three links open `/events`
**Business Rule**: `FeaturedEvents` uses `limit: 6`
**Suggested Layer**: E2E / Component

---

### TC-027: Health endpoint reports status
**Category**: Happy Path
**Priority**: P2
**Preconditions**: Backend and database running
**Steps**:
1. Send `GET /api/health` without a token
**Expected Results**: 200 with `status: "ok"`, an ISO timestamp and `dbStatus: "connected"`
**Business Rule**: `app.js` health check
**Suggested Layer**: API

---

## Business Rules

### TC-100: FIFO pruning — 10th booking replaces oldest booking from a different event
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User has exactly 9 bookings, each for a different event
**Steps**:
1. Note the ID of the oldest booking
2. Create a 10th booking via `POST /api/bookings` for an event that the oldest booking isn't for
3. Send `GET /api/bookings`
**Expected Results**: `pagination.total` is still 9, the oldest booking is gone (`GET /api/bookings/:oldId` returns 404), and the new booking is present
**Business Rule**: Max 9 bookings per user; FIFO pruning prefers deleting a booking for a different event
**Suggested Layer**: API

---

### TC-101: FIFO pruning — same-event fallback permanently burns a seat
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has exactly 9 bookings, all for the same **user-created** event X, and X has seats left
**Steps**:
1. Note `availableSeats` for X from `GET /api/events/:id`
2. Create a 10th booking for X with quantity q
3. Fetch X again
**Expected Results**: The oldest booking is deleted and the new one is created. The displayed seats change by `+oldQty − q − q`: the deleted booking's quantity comes back, the new booking subtracts q, and `decrementSeats` permanently burns another q
**Business Rule**: `sameEventFallback` path in `bookingService.createBooking`
**Suggested Layer**: API

---

### TC-102: Booking reference first character matches event title first character
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User is logged in; an event with a known title exists (e.g. "Tech Conference Bangalore")
**Steps**:
1. Book the event
2. Read `bookingRef` from the confirmation card or the API response
**Expected Results**: `bookingRef` matches `/^T-[A-Z0-9]{6}$/`, i.e. the uppercased first character of the title, a hyphen and 6 uppercase alphanumerics
**Business Rule**: Rule 7: `randomRef` sets `prefix = eventTitle[0].toUpperCase()`
**Suggested Layer**: E2E / API

---

### TC-103: Refund eligibility — single ticket booking is eligible
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User has a booking with quantity = 1
**Steps**:
1. Navigate to `/bookings/:id` for that booking
2. Click `[data-testid="check-refund-btn"]`
3. Wait for `[data-testid="refund-result"]` to be visible (timeout over 4s)
**Expected Results**: The result reads "Eligible for refund. Single-ticket bookings qualify for a full refund." and is styled green
**Business Rule**: Rule 8: quantity === 1 means eligible
**Suggested Layer**: E2E

---

### TC-104: Refund eligibility — multi-ticket booking is NOT eligible
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User has a booking with quantity = 3
**Steps**:
1. Navigate to `/bookings/:id` for that booking
2. Click "Check eligibility for refund?"
3. Wait for `[data-testid="refund-result"]`
**Expected Results**: The result reads "Not eligible for refund. Group bookings (3 tickets) are non-refundable." and is styled red, with the correct quantity
**Business Rule**: Rule 8: quantity > 1 means not eligible
**Suggested Layer**: E2E

---

### TC-105: Refund eligibility spinner shows for approximately 4 seconds
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click "Check eligibility for refund?"
2. Check right away for `[data-testid="refund-spinner"]` with the text "Checking your refund eligibility…"
3. Wait for the result
**Expected Results**: The spinner appears immediately, the result appears after about 4s, and the spinner is then gone. With Playwright's default 5s expect timeout, the test must pass an explicit timeout (e.g. 6000) or use `page.clock`
**Business Rule**: Rule 8: `setTimeout(..., 4000)` in `RefundEligibility`
**Suggested Layer**: Component / E2E

---

### TC-106: Total price is calculated as price × quantity
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User books an event with a known price
**Steps**:
1. Book "Tech Conference Bangalore" ($1499) with quantity 3
2. Open the booking detail page
**Expected Results**: "Total Paid" shows `$4,497` (USD, no decimals), and the API's `totalPrice` equals `event.price × quantity`
**Business Rule**: Rule 9: `totalPrice = event.price × quantity`
**Suggested Layer**: E2E / API

---

### TC-107: Bookings API pagination metadata
**Category**: Business Rule
**Priority**: P2
**Preconditions**: User has 9 bookings (the maximum)
**Steps**:
1. Send `GET /api/bookings` with no query params
2. Send `GET /api/bookings?page=1&limit=4`
**Expected Results**: Step 1 returns 9 items with `pagination = { total: 9, page: 1, limit: 10, totalPages: 1 }`. Step 2 returns 4 items with `totalPages: 3`
**Business Rule**: Rule 4; the default `limit` in `bookingService.getBookings` is 10. The UI also requests `limit: 10`, so with at most 9 bookings the UI never shows more than one page
**Suggested Layer**: API

---

### TC-108: Cancelling a booking restores the user's available seats (static and dynamic events)
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has a booking with quantity q for event X. Run once with X static and once with X user-created
**Steps**:
1. Note `availableSeats` for X (`GET /api/events/:id` or the event page)
2. Cancel the booking
3. Fetch X again
**Expected Results**: `availableSeats` goes up by q
**Business Rule**: `eventService` computes seats for **all** events as `event.availableSeats − sum(this user's booked quantities)`. This differs from business-rules.md §6, which says static events use a fixed DB value
**Suggested Layer**: API / E2E

---

### TC-109: "Clear all bookings" control is always visible on the bookings page
**Category**: Business Rule
**Priority**: P2
**Preconditions**: Run once with bookings and once with zero bookings
**Steps**:
1. Navigate to `/bookings`
**Expected Results**: In both cases the "Clear all bookings" link and the helper text "Do this often for clean test data." are visible in the page header
**Business Rule**: The button is rendered without depending on the booking count
**Suggested Layer**: E2E / Component

---

### TC-110: Booking a static event reduces seats only in the booking user's sandbox
**Category**: Business Rule
**Priority**: P0
**Preconditions**: Users A and B are logged in; static event S is not booked by either
**Steps**:
1. A and B each note `availableSeats` for S (value V)
2. A books S with quantity 2
3. A and B each fetch S again
**Expected Results**: A sees V − 2 and B still sees V
**Business Rule**: Rule 2 (sandbox isolation); per-user seat computation in `eventService`
**Suggested Layer**: API

---

### TC-111: Clear all restores seats for every booked event
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has bookings for events X (qty 2) and Y (qty 3)
**Steps**:
1. Note seats for X and Y
2. Send `DELETE /api/bookings`
3. Fetch X and Y again
**Expected Results**: X goes up by 2 and Y by 3
**Business Rule**: Seats are computed from existing bookings, so deleting the bookings frees their seats
**Suggested Layer**: API

---

### TC-112: Deleting a user-created event removes its bookings from My Bookings
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User created event E and has a booking for E and a booking for another event
**Steps**:
1. Delete E via `/admin/events` or `DELETE /api/events/:id`
2. Open `/bookings`
3. Open the old `/bookings/:id` URL for E's booking
**Expected Results**: Only the other booking is listed, and the old URL shows "Booking not found"
**Business Rule**: Prisma `onDelete: Cascade` from Event to Booking
**Suggested Layer**: E2E / API

---

### TC-113: Booking ref prefix is uppercased for titles starting with a lowercase letter
**Category**: Business Rule
**Priority**: P2
**Preconditions**: User created an event titled "yoga retreat"
**Steps**:
1. Book the event
**Expected Results**: `bookingRef` starts with `Y-`
**Business Rule**: Rule 7: `toUpperCase()` on the first character
**Suggested Layer**: API / Unit

---

### TC-114: Event FIFO pruning: the 7th event replaces the oldest
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User has exactly 6 own events, E1 oldest
**Steps**:
1. Create E7
**Expected Results**: E7 exists, E1 is gone, the user still has 6 own events and static events are unaffected
**Business Rule**: Rule 3; `MAX_USER_DYNAMIC_EVENTS = 6`
**Suggested Layer**: API

---

### TC-115: Event pruning also deletes bookings on the pruned event
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has 6 own events and a booking on the oldest
**Steps**:
1. Create a 7th event
2. Open `/bookings`
**Expected Results**: Expected per schema: the booking is cascade-deleted. Confirm with the product owner that this is intended and that the user is warned
**Business Rule**: Rule 3; `onDelete: Cascade`
**Suggested Layer**: API / E2E
**Note**: The form's warning mentions only the event, not its bookings (D8).

---

### TC-116: Static events do not count toward the 6-event limit
**Category**: Business Rule
**Priority**: P1
**Preconditions**: Seeded static events; user has 5 own events
**Steps**:
1. Create a 6th own event
**Expected Results**: Nothing is pruned
**Business Rule**: Rule 3; `countUserDynamic`
**Suggested Layer**: API

---

### TC-117: Static events cannot be edited or deleted
**Category**: Business Rule
**Priority**: P0
**Preconditions**: Logged in
**Steps**:
1. Look at a static row in `/admin/events`
2. Send `PUT` and `DELETE /api/events/:staticId` with a valid body
**Expected Results**: The row shows "Read-only" with no buttons. The API returns 403 "Cannot modify a static event" and "Cannot delete a static event", and the event is unchanged
**Business Rule**: Rule 3
**Suggested Layer**: API + Component

---

### TC-118: Changing total seats updates availability
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User owns an event with 10 seats and no bookings
**Steps**:
1. Edit Total Seats to 100
2. View the event
3. Edit Total Seats to 5
**Expected Results**: Availability follows the total: 100 / 100, then 5 / 5
**Business Rule**: Rule 6: available = total − booked
**Suggested Layer**: API / E2E
**Note**: Suspected defect D9: expect 10 / 100 and then 10 / 5.

---

### TC-119: Editing price does not change existing bookings
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has a 2-ticket booking on own event priced $50
**Steps**:
1. Change the price to $80
2. Open the booking detail
**Expected Results**: "Total Paid" is still $100. Decide whether "Price per ticket" should show the price paid; it currently shows the live price ($80)
**Business Rule**: Rule 9; `totalPrice` is stored at booking time
**Suggested Layer**: API / E2E

---

### TC-120: Sandbox banner appears only above 5 listed events
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User can create events; 3 static events seeded
**Steps**:
1. View `/events` with 5 events listed
2. Add one more and view again
**Expected Results**: No banner at 5. At 6 the banner mentions "9 bookings" and "6 custom events"
**Business Rule**: Rule 5; `events.length > 5`
**Suggested Layer**: Component

---

### TC-121: Static events are listed first, then own events newest first
**Category**: Business Rule
**Priority**: P2
**Preconditions**: User has at least 2 own events
**Steps**:
1. Send `GET /api/events`
**Expected Results**: All static events come before own events, and own events are ordered by `createdAt` descending
**Business Rule**: `orderBy: [isStatic desc, createdAt desc]`
**Suggested Layer**: API

---

### TC-122: Price summary updates with quantity
**Category**: Business Rule
**Priority**: P1
**Preconditions**: Event priced $300
**Steps**:
1. Click + twice, then − once
**Expected Results**: The summary shows "$300 × 3 tickets" / $900, then "$300 × 2 tickets" / $600
**Business Rule**: Rule 9
**Suggested Layer**: Component

---

### TC-123: Past events cannot be booked
**Category**: Business Rule
**Priority**: P1
**Preconditions**: An event whose date has passed (the seeded events are dated April, July and October 2026)
**Steps**:
1. Open the event and try to book it
2. Send `POST /api/bookings` for it
**Expected Results**: Booking is refused, and the event isn't listed under "Upcoming Events". Confirm this rule with the product owner
**Business Rule**: Create requires a future date; no equivalent booking rule is documented
**Suggested Layer**: API
**Note**: Suspected gap D17: neither booking nor listing checks the date.

---

### TC-124: Issued token expires after 7 days
**Category**: Business Rule
**Priority**: P1
**Preconditions**: None
**Steps**:
1. Log in through the API
2. Decode the JWT payload
**Expected Results**: `exp − iat` is 604800 seconds and the payload has `userId` and `email` but no password data
**Business Rule**: `signToken` uses `expiresIn: 7d`
**Suggested Layer**: API / Unit

---

## Security

### TC-200: Cross-user booking access returns "Access Denied" (UI)
**Category**: Security
**Priority**: P0
**Preconditions**: Test accounts A (rahulshetty1@gmail.com) and B (rahulshetty1@yahoo.com); A has a booking
**Steps**:
1. Log in as A, create a booking and note its ID
2. Log out (clear `eventhub_token` from localStorage)
3. Log in as B
4. Navigate to `/bookings/:A_booking_id`
**Expected Results**: The page shows the title "Access Denied", the text "You are not authorized to view this booking." and a "View My Bookings" button. A's details are not shown
**Business Rule**: Rule 2; the frontend renders "Access Denied" for a 403
**Suggested Layer**: E2E

---

### TC-201: Cross-user booking access returns 403 via API
**Category**: Security
**Priority**: P0
**Preconditions**: A has a booking; B has a valid JWT
**Steps**:
1. Send `GET /api/bookings/:A_booking_id` with B's JWT
**Expected Results**: 403 with `{ success: false, error: "You are not authorized to view this booking" }` and no booking data
**Business Rule**: `getBookingById` throws `ForbiddenError` when `booking.userId !== userId`
**Suggested Layer**: API

---

### TC-202: Cross-user booking cancellation is rejected and does not delete the booking
**Category**: Security
**Priority**: P0
**Preconditions**: A has a booking; B has a valid JWT
**Steps**:
1. Send `DELETE /api/bookings/:A_booking_id` with B's JWT
2. Send `GET /api/bookings/:A_booking_id` with A's JWT
**Expected Results**: Step 1 returns **404** "Booking with id X not found". The lookup is limited to B's own bookings, so the `ForbiddenError` branch can't be reached. Step 2 returns 200, so the booking still exists
**Business Rule**: `cancelBooking` uses `bookingRepository.findById(id, userId)`
**Suggested Layer**: API
**Note**: The previous revision expected 403. The status differs from GET (403), which is worth raising with the product owner, but either status is safe as long as nothing is deleted.

---

### TC-203: Unauthenticated access to bookings list returns 401
**Category**: Security
**Priority**: P0
**Preconditions**: No JWT
**Steps**:
1. Send `GET /api/bookings` without an `Authorization` header
**Expected Results**: 401 with `{ success: false, error: "Unauthorized" }`
**Business Rule**: `authMiddleware` on the bookings router
**Suggested Layer**: API

---

### TC-204: Unauthenticated access to booking detail returns 401
**Category**: Security
**Priority**: P0
**Preconditions**: No JWT
**Steps**:
1. Send `GET /api/bookings/:id` without an `Authorization` header
**Expected Results**: 401 "Unauthorized"
**Business Rule**: `authMiddleware`
**Suggested Layer**: API

---

### TC-205: Unauthenticated DELETE /api/bookings returns 401
**Category**: Security
**Priority**: P0
**Preconditions**: No JWT
**Steps**:
1. Send `DELETE /api/bookings` without an `Authorization` header
**Expected Results**: 401, and no bookings are deleted for any user
**Business Rule**: `authMiddleware`
**Suggested Layer**: API

---

### TC-206: Cross-user booking lookup by ref returns 403
**Category**: Security
**Priority**: P1
**Preconditions**: A has a booking with a known ref; B has a valid JWT
**Steps**:
1. Send `GET /api/bookings/ref/:A_ref` with B's JWT
**Expected Results**: 403 "You do not own this booking"
**Business Rule**: `getBookingByRef` ownership check
**Suggested Layer**: API
**Note**: A 403 here, versus 404 for a ref that doesn't exist, reveals that a ref exists. That's low risk, but worth noting.

---

### TC-207: Clear all only deletes the caller's bookings
**Category**: Security
**Priority**: P0
**Preconditions**: A and B each have at least one booking
**Steps**:
1. Send `DELETE /api/bookings` with A's JWT
2. Send `GET /api/bookings` with B's JWT
**Expected Results**: B's bookings are unchanged
**Business Rule**: `deleteAllForUser(userId)` is scoped by user
**Suggested Layer**: API

---

### TC-208: Same-event FIFO fallback on a static event must not change other users' seat counts
**Category**: Security
**Priority**: P1
**Preconditions**: A has 9 bookings, all for static event S. B has no bookings for S and notes S's `availableSeats` (V)
**Steps**:
1. A creates a 10th booking for S with quantity q
2. B fetches S
**Expected Results** (per the sandbox rule): B still sees V
**Business Rule**: Rule 2 (sandbox isolation)
**Suggested Layer**: API
**Note**: Suspected defect D3. `decrementSeats` changes the shared static event row, so B is likely to see V − q.

---

### TC-209: Booking another user's dynamic event returns 404
**Category**: Security
**Priority**: P1
**Preconditions**: A created event E; B has a valid JWT
**Steps**:
1. Send `POST /api/bookings` with `eventId: E.id` and B's JWT
**Expected Results**: 404 "Event with id X not found", and no booking is created
**Business Rule**: `eventRepository.findById` only returns static events or events the user owns
**Suggested Layer**: API

---

### TC-210: Expired or tampered JWT on bookings page logs the user out
**Category**: Security
**Priority**: P1
**Preconditions**: User is logged in
**Steps**:
1. Set `localStorage.eventhub_token` to an invalid or expired token
2. Navigate to `/bookings`
**Expected Results**: The API returns 401 "Invalid or expired token", the token is removed from localStorage, and the browser goes to `/login`
**Business Rule**: `authMiddleware`; the axios response interceptor in `lib/api/client.js`
**Suggested Layer**: E2E

---

### TC-211: Bookings list contains only the caller's bookings
**Category**: Security
**Priority**: P0
**Preconditions**: A and B both have bookings
**Steps**:
1. Send `GET /api/bookings` with A's JWT
2. Try to widen the results with `?eventId=<event B booked>` and other query params
**Expected Results**: Every returned booking has `userId === A.id`
**Business Rule**: `bookingRepository.findAll` always filters on `userId`
**Suggested Layer**: API

---

### TC-212: Protected pages redirect anonymous users to login
**Category**: Security
**Priority**: P0
**Preconditions**: No token in localStorage
**Steps**:
1. Visit `/`, `/events`, `/events/1`, `/bookings`, `/bookings/1`, `/admin/events` and `/admin/bookings`
**Expected Results**: Every page redirects to `/login` without showing protected content
**Business Rule**: `AuthGuard`
**Suggested Layer**: E2E

---

### TC-213: Events API requires a token
**Category**: Security
**Priority**: P0
**Preconditions**: No JWT
**Steps**:
1. Send GET list, GET by id, POST, PUT and DELETE to `/api/events`
**Expected Results**: All return 401 `{ success: false, error: "Unauthorized" }` and nothing changes
**Business Rule**: `authMiddleware` on the events router
**Suggested Layer**: API

---

### TC-214: A user cannot view, edit or delete another user's event
**Category**: Security
**Priority**: P0
**Preconditions**: User A owns event E; logged in as B
**Steps**:
1. Send GET, PUT (valid body) and DELETE for E as B
2. Open `/events/:E` as B
**Expected Results**: All API calls return 404, the page shows "Event not found", and E is unchanged for A
**Business Rule**: Rule 2; `findById` is scoped to static or own events
**Suggested Layer**: API + E2E
**Note**: The API returns 404, not the 403 that CLAUDE.md describes.

---

### TC-215: Events list and search never expose other users' events
**Category**: Security
**Priority**: P0
**Preconditions**: User A owns an event with a unique title
**Steps**:
1. As B, list events
2. Search for the title
3. Repeat with category and city filters
**Expected Results**: A's event never appears and isn't counted in `pagination.total`
**Business Rule**: Rule 2; ownership clause kept when searching
**Suggested Layer**: API

---

### TC-216: Protected event fields cannot be set by the client
**Category**: Security
**Priority**: P1
**Preconditions**: Logged in as B
**Steps**:
1. `POST /api/events` with extra `isStatic: true`, `userId: <A>`, `availableSeats: 999`
2. Repeat with PUT
**Expected Results**: The extra fields are ignored: `isStatic` is false, `userId` is B and seats match `totalSeats`
**Business Rule**: Whitelisted payload in `eventService`
**Suggested Layer**: API

---

### TC-217: Protected booking fields cannot be set by the client
**Category**: Security
**Priority**: P1
**Preconditions**: Logged in
**Steps**:
1. `POST /api/bookings` with extra `totalPrice: 0`, `userId`, `status` and `bookingRef`
**Expected Results**: The server ignores them: the price is computed, the owner is the caller and status is "confirmed"
**Business Rule**: `createBooking` sets fields explicitly
**Suggested Layer**: API

---

### TC-218: Login does not reveal whether an email is registered
**Category**: Security
**Priority**: P0
**Preconditions**: One registered and one unregistered email
**Steps**:
1. Log in with the wrong password for the registered email
2. Log in with the unregistered email
**Expected Results**: Same status and message: 400 "Invalid email or password"
**Business Rule**: `authService.login`
**Suggested Layer**: API
**Note**: Response time may still differ because bcrypt runs only for existing users.

---

### TC-219: Password is never returned or stored in plain text
**Category**: Security
**Priority**: P0
**Preconditions**: New account
**Steps**:
1. Register, log in and call `/api/auth/me`
2. Inspect the user row in a test database
**Expected Results**: No response contains a password or hash. The stored value is a bcrypt hash
**Business Rule**: `bcrypt.hash(password, 10)`
**Suggested Layer**: API

---

### TC-220: Forged tokens are rejected
**Category**: Security
**Priority**: P0
**Preconditions**: A valid token
**Steps**:
1. Change `userId` in the payload and keep the signature
2. Send a token with `alg: none`
3. Send one signed with a different secret
4. Send the header without "Bearer "
**Expected Results**: All return 401: "Invalid or expired token" for the first three and "Unauthorized" for the last
**Business Rule**: `jwt.verify`
**Suggested Layer**: API

---

### TC-221: API enforces the same password policy as the register page
**Category**: Security
**Priority**: P1
**Preconditions**: None
**Steps**:
1. `POST /api/auth/register` with password `aaaaaa`
**Expected Results**: 400, matching the UI policy (8+ characters, uppercase, number, symbol)
**Business Rule**: `PASSWORD_RULES` in the register page
**Suggested Layer**: API
**Note**: Suspected defect D13: the API requires only 6 characters, so this returns 201.

---

### TC-222: Repeated failed logins are limited
**Category**: Security
**Priority**: P2
**Preconditions**: Test environment you are authorised to test
**Steps**:
1. Send 20 failed logins for one account in quick succession
**Expected Results**: Attempts are throttled, e.g. 429. Agree the threshold with the team first
**Business Rule**: OWASP authentication guidance; no documented rule
**Suggested Layer**: API
**Note**: No rate limiting exists in `app.js`. Do not run against the hosted site.

---

### TC-223: Token use after logout
**Category**: Security
**Priority**: P2
**Preconditions**: Logged in; token copied
**Steps**:
1. Log out
2. Call `GET /api/bookings` with the copied token
**Expected Results**: Record the behaviour: the token stays valid until it expires because logout is client-side only. Confirm the risk is accepted
**Business Rule**: `useAuth.logout`; stateless JWT
**Suggested Layer**: API

---

### TC-224: Event text is not executed as HTML
**Category**: Security
**Priority**: P0
**Preconditions**: Logged in
**Steps**:
1. Create an event with title `<img src=x onerror=alert(1)>` and a script tag in the description
2. View it in the list, detail, admin table and booking pages
**Expected Results**: The text is shown literally and no dialog appears
**Business Rule**: React escaping
**Suggested Layer**: E2E

---

### TC-225: Customer name is not executed as HTML
**Category**: Security
**Priority**: P1
**Preconditions**: Logged in
**Steps**:
1. Book with name `<script>alert(1)</script>`
2. View the confirmation, booking detail and admin modal
**Expected Results**: The name is shown literally and no script runs
**Business Rule**: React escaping
**Suggested Layer**: E2E

---

### TC-226: Search is safe from SQL injection
**Category**: Security
**Priority**: P1
**Preconditions**: Logged in
**Steps**:
1. Search for `' OR 1=1 --` and `%`
2. Compare results with TC-215
**Expected Results**: No SQL error and no other user's events. Record whether `%` and `_` act as wildcards
**Business Rule**: Prisma parameterised queries
**Suggested Layer**: API

---

### TC-227: Object-style query parameters cannot alter filters
**Category**: Security
**Priority**: P1
**Preconditions**: Logged in
**Steps**:
1. Send `GET /api/events?category[not]=Concert`
2. Send `GET /api/events?search=a&search=b`
3. Send `GET /api/bookings?status[not]=confirmed`
**Expected Results**: 400 or treated as plain text, never 500, and no other user's data is returned
**Business Rule**: Input validation; ownership clause
**Suggested Layer**: API
**Note**: Suspected defect D16: `qs` parses these into objects and arrays that reach Prisma unvalidated.

---

### TC-228: CORS allows only the configured origin
**Category**: Security
**Priority**: P2
**Preconditions**: `CORS_ORIGIN` set
**Steps**:
1. Send a request with `Origin: https://evil.example`
**Expected Results**: `Access-Control-Allow-Origin` does not echo the foreign origin
**Business Rule**: `cors({ origin: CORS_ORIGIN })`
**Suggested Layer**: API

---

### TC-229: Unexpected errors hide internals in production
**Category**: Security
**Priority**: P1
**Preconditions**: Backend started with `NODE_ENV=production`
**Steps**:
1. Trigger a 500 (see TC-333)
**Expected Results**: The body says "Internal server error" with no stack, SQL or Prisma text
**Business Rule**: `errorHandler` fallback
**Suggested Layer**: API

---

## Negative / Error

### TC-300: Navigate to non-existent booking ID shows "Booking not found"
**Category**: Negative
**Priority**: P1
**Preconditions**: User is logged in
**Steps**:
1. Navigate to `/bookings/99999999`
**Expected Results**: The page shows "Booking not found", "This booking doesn't exist or may have been cancelled." and a "View My Bookings" button
**Business Rule**: `getBookingById` returns 404, and the frontend shows the not-found state for any status other than 403
**Suggested Layer**: E2E

---

### TC-301: GET /api/bookings/:id with non-existent ID returns 404
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. Send `GET /api/bookings/99999999`
**Expected Results**: 404 with "Booking with id 99999999 not found"
**Business Rule**: `getBookingById` throws `NotFoundError`
**Suggested Layer**: API

---

### TC-302: Create booking with insufficient seats returns 400
**Category**: Negative
**Priority**: P0
**Preconditions**: The user's personal available seats for event X are 0 (e.g. a user-created event with 1 seat, already booked)
**Steps**:
1. Send `POST /api/bookings` with `quantity: 1` for X
**Expected Results**: 400 with "Only 0 seat(s) available, but 1 requested"
**Business Rule**: `InsufficientSeatsError` when `personalAvailable < quantity`
**Suggested Layer**: API

---

### TC-303: Create booking for non-existent event returns 404
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. Send `POST /api/bookings` with `eventId: 99999999` and otherwise valid fields
**Expected Results**: 404 with "Event with id 99999999 not found"
**Business Rule**: Event lookup fails, so `NotFoundError` is thrown
**Suggested Layer**: API

---

### TC-304: Create booking with missing required fields returns 400
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. Send `POST /api/bookings` with `{}`
2. Repeat, leaving out one field at a time (`eventId`, `customerName`, `customerEmail`, `customerPhone`, `quantity`)
**Expected Results**: 400 with `{ success: false, error: "Validation failed", details: [{ field, message }] }`. Each missing field appears in `details` with a "… is required" message
**Business Rule**: `validateCreateBooking`
**Suggested Layer**: API

---

### TC-305: Create booking with quantity = 0 or negative returns 400
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. `POST /api/bookings` with `quantity: 0`
2. `POST /api/bookings` with `quantity: -1`
**Expected Results**: 400, with `details` containing "Quantity must be an integer between 1 and 10"
**Business Rule**: `isInt({ min: 1, max: 10 })`
**Suggested Layer**: API

---

### TC-306: Create booking with quantity > 10 returns 400
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. `POST /api/bookings` with `quantity: 11`
**Expected Results**: 400 with the same quantity message as TC-305
**Business Rule**: Quantity must be 1–10
**Suggested Layer**: API

---

### TC-307: Cancel a booking that has already been cancelled returns 404
**Category**: Negative
**Priority**: P1
**Preconditions**: User has a booking
**Steps**:
1. `DELETE /api/bookings/:id`
2. Repeat the same request
**Expected Results**: The second request returns 404 "Booking with id X not found"
**Business Rule**: `cancelBooking` → `findById` returns null
**Suggested Layer**: API

---

### TC-308: Bookings page shows error state when the API fails
**Category**: Negative
**Priority**: P2
**Preconditions**: `GET /api/bookings` is mocked with `page.route` to return 500 (or the backend is down)
**Steps**:
1. Navigate to `/bookings`
**Expected Results**: The page shows "Couldn't load bookings", "Failed to connect to the server. Please try again." and a "Retry" button
**Business Rule**: `isError` branch in `BookingsContent`
**Suggested Layer**: Component / E2E

---

### TC-309: Clear all failure is reported to the user
**Category**: Negative
**Priority**: P1
**Preconditions**: User has bookings; `DELETE /api/bookings` is mocked to return 500
**Steps**:
1. Click "Clear all bookings" and accept the confirm dialog
**Expected Results**: An error is shown (e.g. an error toast), the button goes back to "Clear all bookings", and the bookings are still listed
**Business Rule**: Errors should be visible to the user
**Suggested Layer**: E2E
**Note**: Suspected defect D2. There's no `catch`, so currently nothing is shown and an unhandled promise rejection is logged in the console.

---

### TC-310: Non-numeric booking ID is handled gracefully
**Category**: Negative
**Priority**: P2
**Preconditions**: User is authenticated
**Steps**:
1. Send `GET /api/bookings/abc`
2. Send `DELETE /api/bookings/abc`
3. Navigate to `/bookings/abc`
**Expected Results**: The API returns 400 or 404, not 500, and the UI shows "Booking not found"
**Business Rule**: Robust input handling
**Suggested Layer**: API
**Note**: Suspected defect D6 (`Number('abc')` gives `NaN`, which reaches Prisma). Check what it actually returns.

---

### TC-311: Invalid customer email returns 400
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. `POST /api/bookings` with `customerEmail` set to `"not-an-email"`, `"a@"` and `"@b.com"`
**Expected Results**: 400, with `details` containing field `customerEmail` and "Customer email must be a valid email address"
**Business Rule**: `isEmail()`
**Suggested Layer**: API

---

### TC-312: Invalid customer phone returns 400
**Category**: Negative
**Priority**: P1
**Preconditions**: User is authenticated
**Steps**:
1. `POST /api/bookings` with `customerPhone: "123456789"` (9 characters)
2. Repeat with `customerPhone: "98765abcde"`
**Expected Results**: Step 1 gives 400 "Customer phone must be at least 10 digits". Step 2 gives 400 "Customer phone must contain only digits and +, -, spaces, or parentheses"
**Business Rule**: `customerPhone` validator
**Suggested Layer**: API

---

### TC-313: Customer name too short or whitespace-only returns 400
**Category**: Negative
**Priority**: P2
**Preconditions**: User is authenticated
**Steps**:
1. `POST /api/bookings` with `customerName: "A"`
2. Repeat with `customerName: "   "`
**Expected Results**: Step 1 gives 400 "Customer name must be at least 2 characters". Step 2 gives 400 "Customer name is required" (the value is trimmed first)
**Business Rule**: `trim().notEmpty().isLength({ min: 2 })`
**Suggested Layer**: API

---

### TC-314: Non-integer quantity returns 400
**Category**: Negative
**Priority**: P2
**Preconditions**: User is authenticated
**Steps**:
1. `POST /api/bookings` with `quantity: 2.5`, then `"abc"`, then `null`
**Expected Results**: 400 for each. A numeric string such as `"2"` is accepted and stored as 2
**Business Rule**: `isInt(...).toInt()`
**Suggested Layer**: API

---

### TC-315: Failed cancellation shows an error and keeps the booking
**Category**: Negative
**Priority**: P2
**Preconditions**: `DELETE /api/bookings/:id` is mocked to return 500
**Steps**:
1. Open the booking detail page, click "Cancel Booking", then "Yes, cancel it"
2. Repeat from a list card
**Expected Results**: An error toast shows the API error message, the dialog closes, there's no redirect, and the booking is still shown
**Business Rule**: `onError` handlers in `BookingDetailPage` and `BookingCard`
**Suggested Layer**: Component / E2E

---

### TC-316: Lookup of non-existent booking ref returns 404
**Category**: Negative
**Priority**: P2
**Preconditions**: User is authenticated
**Steps**:
1. `GET /api/bookings/ref/Z-000000`
**Expected Results**: 404 with `Booking with reference "Z-000000" not found`
**Business Rule**: `getBookingByRef` throws `NotFoundError`
**Suggested Layer**: API

---

### TC-317: Login with a wrong password shows an error
**Category**: Negative
**Priority**: P0
**Preconditions**: Registered account that is not a demo email
**Steps**:
1. Submit a wrong password of 6+ characters
**Expected Results**: Toast "Invalid email or password", the user stays on `/login` and no token is stored
**Business Rule**: `authService.login`; login `catch`
**Suggested Layer**: E2E

---

### TC-318: Login form validates before calling the API
**Category**: Negative
**Priority**: P1
**Preconditions**: On `/login`
**Steps**:
1. Submit empty
2. Submit `abc` with password `12345`
**Expected Results**: "Enter a valid email" and "Password must be at least 6 characters" are shown and no login request is sent
**Business Rule**: `LoginPage.validate`
**Suggested Layer**: Component

---

### TC-319: Registering an existing email is rejected
**Category**: Negative
**Priority**: P0
**Preconditions**: Email already registered
**Steps**:
1. Register the same email again
**Expected Results**: Toast "Email already registered", the user stays on `/register` and no second account is created. API returns 400
**Business Rule**: `authService.register`
**Suggested Layer**: API + E2E
**Note**: api-reference.md says 409; the code returns 400.

---

### TC-320: Register form rejects a weak password
**Category**: Negative
**Priority**: P1
**Preconditions**: On `/register`
**Steps**:
1. Try passwords that each miss one rule: length, uppercase, number, symbol
**Expected Results**: "Password does not meet the requirements below" is shown and no request is sent
**Business Rule**: `PASSWORD_RULES`
**Suggested Layer**: Component

---

### TC-321: Register form rejects mismatched passwords
**Category**: Negative
**Priority**: P1
**Preconditions**: On `/register`
**Steps**:
1. Enter two different valid passwords and submit
**Expected Results**: "Passwords do not match" is shown and no request is sent
**Business Rule**: `RegisterPage.validate`
**Suggested Layer**: Component

---

### TC-322: Auth API validates its input
**Category**: Negative
**Priority**: P1
**Preconditions**: None
**Steps**:
1. POST to register and login with a missing email, malformed email, missing password and 5-character password
**Expected Results**: 400 "Validation failed" with `details` naming each invalid field
**Business Rule**: `validateAuth`
**Suggested Layer**: API

---

### TC-323: Non-string credentials are rejected cleanly
**Category**: Negative
**Priority**: P2
**Preconditions**: None
**Steps**:
1. Register with `{"email":"new@example.com","password":12345678}`
2. Register with the email as an array
**Expected Results**: 400, not 500
**Business Rule**: Input validation
**Suggested Layer**: API
**Note**: Suspected defect D14: a numeric password passes validation and bcrypt then throws.

---

### TC-324: Non-existent event shows "Event not found"
**Category**: Negative
**Priority**: P1
**Preconditions**: Logged in
**Steps**:
1. Open `/events/99999999`
2. Send `GET /api/events/99999999`
**Expected Results**: The page shows "Event not found" with a "Browse Events" button. API returns 404
**Business Rule**: `EventDetailPage`; `NotFoundError`
**Suggested Layer**: E2E / API

---

### TC-325: Non-numeric event ID is handled
**Category**: Negative
**Priority**: P2
**Preconditions**: Logged in
**Steps**:
1. Open `/events/abc`
2. Send GET and DELETE to `/api/events/abc`
**Expected Results**: 400 or 404, not 500, and the UI shows "Event not found"
**Business Rule**: Robust input handling
**Suggested Layer**: API
**Note**: Same cause as D6: `Number("abc")` is `NaN`.

---

### TC-326: Booking form shows inline validation errors
**Category**: Negative
**Priority**: P0
**Preconditions**: On an event page
**Steps**:
1. Submit empty
2. Submit a 1-character name, email `abc` and a 9-digit phone
**Expected Results**: "Name must be at least 2 chars", "Enter a valid email" and "Enter a valid 10-digit phone" are shown and no request is sent
**Business Rule**: `BookingForm.validate`
**Suggested Layer**: Component

---

### TC-327: Failed booking keeps the form data
**Category**: Negative
**Priority**: P1
**Preconditions**: Mock `POST /api/bookings` to return 400 with "Only 1 seat(s) available, but 2 requested"
**Steps**:
1. Fill in the form and submit
**Expected Results**: The message appears as an error toast, the form values remain and no confirmation is shown
**Business Rule**: `onError` in `BookingForm`
**Suggested Layer**: Component / E2E

---

### TC-328: A rejected 10th booking must not delete an existing booking
**Category**: Negative
**Priority**: P0
**Preconditions**: User has 9 bookings
**Steps**:
1. Send `POST /api/bookings` for a non-existent event
2. Restore to 9 and book more seats than are available
**Expected Results**: The requests return 404 and 400, and all 9 bookings still exist
**Business Rule**: A failed request must not change data
**Suggested Layer**: API
**Note**: Suspected defect D7: the oldest booking is pruned before the event and seats are checked.

---

### TC-329: Event form shows validation errors
**Category**: Negative
**Priority**: P0
**Preconditions**: On `/admin/events`
**Steps**:
1. Submit empty
2. Submit with a past date, price `-1` and 0 seats
**Expected Results**: Errors: "Title is required", "Venue is required", "City is required", "Event date is required", then "Must be a future date", "Enter a valid price (≥ 0)" and "Must have at least 1 seat". No request is sent
**Business Rule**: `EventForm.validate`
**Suggested Layer**: Component

---

### TC-330: Create event API validates every field
**Category**: Negative
**Priority**: P0
**Preconditions**: Authenticated
**Steps**:
1. POST with each required field missing or blank
2. POST with a past date, a negative price, `totalSeats` 0 and 1.5, and an invalid `imageUrl`
**Expected Results**: 400 "Validation failed" with `details` for the right field each time
**Business Rule**: `validateCreateEvent`
**Suggested Layer**: API

---

### TC-331: A failed 7th event must not delete an existing event
**Category**: Negative
**Priority**: P0
**Preconditions**: User has 6 own events
**Steps**:
1. POST a valid event whose title is 300 characters
**Expected Results**: 400, and all 6 events and their bookings still exist
**Business Rule**: A failed request must not change data
**Suggested Layer**: API
**Note**: Suspected defect D8: pruning happens before the insert, which fails on `VARCHAR(191)`.

---

### TC-332: Edit or delete a non-existent event
**Category**: Negative
**Priority**: P1
**Preconditions**: Authenticated
**Steps**:
1. Send PUT (valid body) and DELETE for ID 99999999
**Expected Results**: Both return 404 "Event with id 99999999 not found"
**Business Rule**: `eventService`
**Suggested Layer**: API

---

### TC-333: Values the database cannot store return 400
**Category**: Negative
**Priority**: P1
**Preconditions**: Authenticated with fewer than 6 events
**Steps**:
1. POST events with a 192-character title, price 99999999999, `totalSeats` 99999999999, and `eventDate` `2099-W01-1`
**Expected Results**: Each returns 400 with a clear message, not 500
**Business Rule**: Column limits: `VARCHAR(191)`, `DECIMAL(10,2)`, `INT`
**Suggested Layer**: API
**Note**: Suspected defect D18: all of these pass the validator.

---

### TC-334: Malformed JSON returns 400
**Category**: Negative
**Priority**: P1
**Preconditions**: None
**Steps**:
1. POST `{bad` to `/api/auth/login` with a JSON content type
**Expected Results**: 400 with a generic message
**Business Rule**: HTTP semantics; `errorHandler`
**Suggested Layer**: API
**Note**: Defect D15: returned 500 in an isolated check of `errorHandler`.

---

### TC-335: Unknown API route returns JSON 404
**Category**: Negative
**Priority**: P2
**Preconditions**: None
**Steps**:
1. Send `GET /api/unknown`
**Expected Results**: 404 `{ success: false, error: "Route GET /api/unknown not found" }`
**Business Rule**: `app.js` 404 handler
**Suggested Layer**: API

---

### TC-336: Events list shows an error state with Retry
**Category**: Negative
**Priority**: P1
**Preconditions**: Mock `GET /api/events` to fail, then succeed
**Steps**:
1. Open `/events`
2. Click Retry
**Expected Results**: "Couldn't load events" is shown, then the events load
**Business Rule**: `isError` in `EventsContent`
**Suggested Layer**: Component

---

### TC-337: Failed event deletion restores the row
**Category**: Negative
**Priority**: P1
**Preconditions**: User owns an event; mock DELETE to return 500
**Steps**:
1. Confirm deletion
**Expected Results**: The row disappears, then returns, and an error toast appears
**Business Rule**: Optimistic delete with rollback
**Suggested Layer**: Component

---

### TC-338: Admin events table shows an error when loading fails
**Category**: Negative
**Priority**: P1
**Preconditions**: Mock `GET /api/events` to return 500
**Steps**:
1. Open `/admin/events`
**Expected Results**: An error state is shown
**Business Rule**: Consistency with `/events`
**Suggested Layer**: Component
**Note**: Suspected defect D21: `isError` is ignored, so "No events yet" is shown instead.

---

### TC-339: A temporary server error does not log the user out
**Category**: Negative
**Priority**: P1
**Preconditions**: Logged in; mock `GET /api/auth/me` to return 500 once
**Steps**:
1. Reload the page
2. Remove the mock and reload
**Expected Results**: The user is still logged in after the second reload
**Business Rule**: Only 401 means the token is invalid
**Suggested Layer**: E2E
**Note**: Suspected defect D12: any `/auth/me` failure deletes the token.

---

## Edge Cases

### TC-400: Exactly 9 bookings — adding a 10th prunes oldest from a DIFFERENT event (preferred)
**Category**: Edge Case
**Priority**: P0
**Preconditions**: User has exactly 9 bookings. The oldest is for event X, and a newer one is for event Y
**Steps**:
1. Create a 10th booking for event X
**Expected Results**: The count stays at 9. The oldest booking **not for X** is deleted, and the older X booking is kept even though it's the oldest overall
**Business Rule**: `findOldestUserBookingExcludingEvent` runs before the oldest-overall fallback
**Suggested Layer**: API

---

### TC-401: Exactly 9 bookings all from same event — 10th triggers same-event fallback and burns seat
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User has 9 bookings, all for user-created event X
**Steps**:
1. Create a 10th booking for X
2. Fetch X's seats
**Expected Results**: As in TC-101. The count stays at 9, and the event's stored `availableSeats` is permanently lower by the new quantity
**Business Rule**: `sameEventFallback = true` → `decrementSeats`
**Suggested Layer**: API

---

### TC-402: Booking with quantity = 1 (minimum) — full happy path
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User is logged in; the event has seats
**Steps**:
1. Open the event detail page and leave the quantity at 1
2. Fill in the customer form and confirm
**Expected Results**: The booking is created with `quantity: 1`, `totalPrice = price`, and the card shows "1 ticket" (singular)
**Business Rule**: Minimum quantity is 1
**Suggested Layer**: E2E

---

### TC-403: Booking with quantity = 10 (maximum)
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User is logged in; the event has at least 10 seats
**Steps**:
1. Open the event detail page and click "+" until the quantity is 10
2. Try clicking "+" again
3. Confirm the booking
**Expected Results**: The quantity stops at 10, the booking is created with `quantity: 10` and `totalPrice = price × 10`
**Business Rule**: Maximum quantity is 10
**Suggested Layer**: E2E

---

### TC-404: Refund eligibility boundary — quantity = 2 is NOT eligible
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User has a booking with quantity 2
**Steps**:
1. Open the booking detail page and check refund eligibility
**Expected Results**: "Not eligible for refund. Group bookings (2 tickets) are non-refundable."
**Business Rule**: Rule 8: 2 is the first ineligible value
**Suggested Layer**: E2E / Component

---

### TC-405: Booking reference uniqueness — collision retry mechanism
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Unit test with `findByRef` mocked to always return an existing booking
**Steps**:
1. Call `generateUniqueRef("Tech")`
**Expected Results**: `findByRef` is called 10 times, then the fallback `T-<last 8 chars of base36 timestamp>` is returned
**Business Rule**: `generateUniqueRef`
**Suggested Layer**: Unit

---

### TC-406: Clear all bookings when only one booking exists
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User has exactly 1 booking
**Steps**:
1. Send `DELETE /api/bookings` (API), or use the UI link and accept the dialog
**Expected Results**: The API returns 200 `{ success: true, message: "1 booking(s) cleared" }`, and the UI shows the empty state
**Business Rule**: `clearAllBookings` returns the deleted count in `message`
**Suggested Layer**: API / E2E

---

### TC-407: Pagination on bookings list (API) — page 2 with partial results
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User has 7 bookings
**Steps**:
1. `GET /api/bookings?page=2&limit=5`
2. `GET /api/bookings?page=3&limit=5`
**Expected Results**: Step 1 returns 2 items with `page: 2, totalPages: 2`. Step 2 returns `data: []` and `total: 7`
**Business Rule**: Pagination in `getBookings` / `findAll`
**Suggested Layer**: API

---

### TC-408: Event title starting with a number — booking ref prefix is that digit
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User created an event titled "100 Days Festival"
**Steps**:
1. Book the event
**Expected Results**: `bookingRef` matches `/^1-[A-Z0-9]{6}$/`
**Business Rule**: `randomRef` prefix logic
**Suggested Layer**: API / Unit

---

### TC-409: Phone made only of allowed symbols is (incorrectly) accepted
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User is authenticated
**Steps**:
1. `POST /api/bookings` with `customerPhone: "----------"`
2. Repeat with `"(((   )))+"`
**Expected Results** (per the domain rule "min 10 digits"): 400
**Business Rule**: Booking model: phone needs at least 10 digits
**Suggested Layer**: API
**Note**: Suspected defect D4. The validator counts characters and accepts symbols, so 201 is likely.

---

### TC-410: Customer email is normalised before storage
**Category**: Edge Case
**Priority**: P3
**Preconditions**: User is authenticated
**Steps**:
1. Book with `customerEmail: "Rahul.Shetty+qa@GMAIL.com"`
2. Open the booking detail page
**Expected Results**: Record what's stored. `normalizeEmail()` is expected to lowercase the address and, for Gmail, strip the dots and the `+tag`, giving `rahulshetty@gmail.com`. Decide with the product owner whether that's acceptable
**Business Rule**: `normalizeEmail()` in `bookingValidator`
**Suggested Layer**: API

---

### TC-411: Quantity exactly equal to remaining seats succeeds; one more fails
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User-created event with `totalSeats: 5`; the user has already booked 3
**Steps**:
1. Book quantity 3
2. Book quantity 2
**Expected Results**: Step 1 returns 400 "Only 2 seat(s) available, but 3 requested". Step 2 returns 201, and the event then shows 0 seats
**Business Rule**: `personalAvailable < quantity` (strict less-than)
**Suggested Layer**: API

---

### TC-412: Clear all with zero bookings
**Category**: Edge Case
**Priority**: P3
**Preconditions**: User has no bookings
**Steps**:
1. `DELETE /api/bookings`
**Expected Results**: 200 with "0 booking(s) cleared"
**Business Rule**: `deleteMany` on an empty set
**Suggested Layer**: API

---

### TC-413: Booking ref lookup is case-(in)sensitive
**Category**: Edge Case
**Priority**: P3
**Preconditions**: User has a booking with ref `T-AB12CD`
**Steps**:
1. `GET /api/bookings/ref/t-ab12cd`
**Expected Results**: Record the behaviour. With MySQL's default `_ci` collation it probably returns the booking; with a case-sensitive collation it returns 404. Settle on the intended behaviour
**Business Rule**: `bookingRef` unique column; DB collation
**Suggested Layer**: API

---

### TC-414: Cancel dialog dismissed by Escape key does not cancel
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click "Cancel Booking"
2. Press Escape
**Expected Results**: The dialog closes, no `DELETE` request is sent, and the booking is still there
**Business Rule**: `Modal` closes on Escape and calls `onClose`
**Suggested Layer**: E2E / Component

---

### TC-415: Leaving the page during the refund check resets it
**Category**: Edge Case
**Priority**: P3
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click "Check eligibility for refund?"
2. Within 4s, go to "My Bookings" and then back to the same booking
**Expected Results**: There are no console errors, and the refund section is back to the idle "Check eligibility for refund?" button, since the result isn't saved
**Business Rule**: `RefundEligibility` keeps its state in the component only
**Suggested Layer**: E2E

---

### TC-416: Customer fields are trimmed before saving
**Category**: Edge Case
**Priority**: P3
**Preconditions**: User is authenticated
**Steps**:
1. Book with `customerName: "  Rahul  "` and `customerPhone: " 9876543210 "`
**Expected Results**: The stored and displayed values are `"Rahul"` and `"9876543210"`
**Business Rule**: `trim()` in the validators
**Suggested Layer**: API

---

### TC-417: Password length boundaries
**Category**: Edge Case
**Priority**: P2
**Preconditions**: None
**Steps**:
1. Register in the UI with a valid 7-character, then 8-character password
2. Register by API with 5, then 6 characters
**Expected Results**: UI: 7 rejected, 8 accepted. API: 5 rejected, 6 accepted (see D13)
**Business Rule**: `PASSWORD_RULES`; `validateAuth`
**Suggested Layer**: Component + API

---

### TC-418: Email matching ignores case
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Registered as `user@example.com`
**Steps**:
1. Log in as `USER@Example.com`
2. Register `USER@Example.com`
**Expected Results**: Login works and registration is rejected as a duplicate
**Business Rule**: Unique email; depends on the MySQL collation
**Suggested Layer**: API
**Note**: Email isn't normalised in code.

---

### TC-419: Simultaneous registrations create one account
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Unused email
**Steps**:
1. Send two register requests for the same email in parallel
**Expected Results**: One returns 201 and the other 400 or 409; exactly one user exists
**Business Rule**: `email @unique`; P2002 maps to 409
**Suggested Layer**: API

---

### TC-420: Passwords longer than 72 bytes
**Category**: Edge Case
**Priority**: P3
**Preconditions**: None
**Steps**:
1. Register with a password of 72 characters plus "X"
2. Log in with the same 72 characters plus "Y"
**Expected Results**: Login fails, or registration rejects passwords over 72 bytes
**Business Rule**: bcrypt uses only the first 72 bytes
**Suggested Layer**: API
**Note**: An isolated bcryptjs check showed the two passwords match.

---

### TC-421: Search with no results, spaces and special characters
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Logged in
**Steps**:
1. Search for `zzzz`, spaces only, `&?#` and an emoji
**Expected Results**: `zzzz` shows "No events found". Other terms are encoded in the URL and don't cause errors
**Business Rule**: Flow 2
**Suggested Layer**: E2E / API

---

### TC-422: Search waits for typing to stop
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Logged in
**Steps**:
1. Type "summit" quickly
**Expected Results**: One search request is sent about 300 ms after the last key
**Business Rule**: `useDebounce(search, 300)`
**Suggested Layer**: Component

---

### TC-423: Invalid page and limit values are handled
**Category**: Edge Case
**Priority**: P1
**Preconditions**: Authenticated
**Steps**:
1. Send `/api/events` with `page=0`, `page=-1`, `page=abc`, `page=9999`, `limit=0`, `limit=-5` and `limit=100000`
2. Repeat on `/api/bookings`
**Expected Results**: No 500s. Invalid values give 400 or defaults, `page=9999` gives an empty list, and `limit` has a maximum
**Business Rule**: Pagination contract
**Suggested Layer**: API
**Note**: Suspected defect D16: negative and very large values reach Prisma.

---

### TC-424: Opening page 2 directly stays on page 2
**Category**: Edge Case
**Priority**: P2
**Preconditions**: More than 12 visible events (seed extra static events or mock the API)
**Steps**:
1. Open `/events?page=2`
2. Reload
**Expected Results**: Page 2 is shown both times
**Business Rule**: `page` is read from the URL
**Suggested Layer**: E2E / Component
**Note**: Suspected defect D11: `EventFilters` removes `page` when it mounts. Seed data plus 6 own events gives only 9, so this needs extra data.

---

### TC-425: Browser Back restores filters
**Category**: Edge Case
**Priority**: P2
**Preconditions**: On `/events`
**Steps**:
1. Select Concert, then Delhi
2. Press Back twice
**Expected Results**: Results and both dropdowns match the URL at each step
**Business Rule**: `EventFilters` local state
**Suggested Layer**: E2E
**Note**: The dropdowns read the URL only on mount, so they may not update.

---

### TC-426: An event in a city outside the filter list
**Category**: Edge Case
**Priority**: P3
**Preconditions**: Event in a city such as "Kochi" or the seeded "Los Angeles"
**Steps**:
1. Look for the city in the filter
2. Open `/events?city=Los%20Angeles`
**Expected Results**: The event is reachable through the filter, or the limitation is accepted. The direct URL returns it
**Business Rule**: The form takes free text; the filter has 6 fixed cities
**Suggested Layer**: E2E

---

### TC-427: Quantity buttons stop at 1 and 10
**Category**: Edge Case
**Priority**: P1
**Preconditions**: Event with more than 10 seats
**Steps**:
1. Check − at quantity 1
2. Click + until it is disabled
**Expected Results**: − is disabled at 1, + is disabled at 10 and "(max 10)" is shown
**Business Rule**: `maxQty = min(10, availableSeats)`
**Suggested Layer**: Component

---

### TC-428: Quantity is capped by remaining seats
**Category**: Edge Case
**Priority**: P1
**Preconditions**: Event with 3 seats left
**Steps**:
1. Click + until it is disabled
**Expected Results**: The maximum is 3 and "(max 3)" is shown
**Business Rule**: `maxQty`
**Suggested Layer**: Component

---

### TC-429: Double-clicking Confirm creates one booking
**Category**: Edge Case
**Priority**: P1
**Preconditions**: Slow network
**Steps**:
1. Double-click "Confirm Booking"
**Expected Results**: One POST is sent and one booking exists
**Business Rule**: Button disabled while `isPending`
**Suggested Layer**: E2E

---

### TC-430: Parallel bookings cannot exceed the available seats
**Category**: Edge Case
**Priority**: P1
**Preconditions**: Own event with 1 seat left
**Steps**:
1. Send two booking requests in parallel
**Expected Results**: One returns 201 and the other 400; total booked never exceeds total seats
**Business Rule**: Seat availability
**Suggested Layer**: API
**Note**: Suspected defect D26: check and insert aren't in one transaction.

---

### TC-431: Free event can be booked
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Own event with price 0
**Steps**:
1. Book 2 tickets
**Expected Results**: Total is $0 and booking succeeds
**Business Rule**: Price minimum is 0
**Suggested Layer**: API / E2E

---

### TC-432: Decimal prices are displayed accurately
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Own event priced $99.50
**Steps**:
1. View the card, detail page and a 2-ticket summary
**Expected Results**: Prices show as $99.50 and $199
**Business Rule**: Rule 9
**Suggested Layer**: Component
**Note**: Suspected defect D19: whole-dollar rounding shows "$100 × 2 tickets" next to $199.

---

### TC-433: Event value boundaries
**Category**: Edge Case
**Priority**: P1
**Preconditions**: Authenticated
**Steps**:
1. Create events with 1 seat, price 0, a 191-character title, and a date one minute ahead
**Expected Results**: All are accepted and displayed correctly
**Business Rule**: `validateCreateEvent` minimums; `VARCHAR(191)`
**Suggested Layer**: API

---

### TC-434: Scientific notation or decimals in Total Seats
**Category**: Edge Case
**Priority**: P1
**Preconditions**: On `/admin/events`
**Steps**:
1. Enter `1e2` in Total Seats and submit
2. Repeat with `1.5`
**Expected Results**: `1e2` creates 100 seats or shows an error, and `1.5` shows an error
**Business Rule**: `Number()` validates but `parseInt()` saves
**Suggested Layer**: Component / E2E
**Note**: Suspected defect D20: both would be saved as 1 seat.

---

### TC-435: Event date keeps its local time through editing
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Browser in Asia/Kolkata, then America/New_York
**Steps**:
1. Create an event at 18:30 local time
2. Click Edit and save without changes
**Expected Results**: The form shows 18:30 and the stored UTC time doesn't change
**Business Rule**: `toLocalDT`
**Suggested Layer**: E2E / Unit

---

### TC-436: Removing an image URL when editing
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Own event with an image
**Steps**:
1. Click Edit, clear Image URL and save
**Expected Results**: The image is removed and the placeholder is shown
**Business Rule**: Optional field can be cleared
**Suggested Layer**: E2E
**Note**: Suspected defect D10: an empty value is sent as `undefined`, so the old image stays.

---

### TC-437: Unsupported image URLs
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Logged in
**Steps**:
1. Create events with `http://…/a.png`, `example.com/a.png` and `ftp://…/a.png`
**Expected Results**: Each is rejected, or the image displays; the page must not crash
**Business Rule**: `isURL()`; `next.config.js` allows only https
**Suggested Layer**: E2E
**Note**: Suspected defect D23: all three pass validation.

---

### TC-438: Editing an event whose date has passed
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Own event with a past date
**Steps**:
1. Change only the title and save
**Expected Results**: Decide the expected rule: currently blocked with "Must be a future date"
**Business Rule**: `validateCreateEvent` also runs on PUT
**Suggested Layer**: API
**Note**: See D17.

---

### TC-439: Parallel creates respect the 6-event limit
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User has 5 own events
**Steps**:
1. Send 3 create requests in parallel
**Expected Results**: The user ends with at most 6 own events
**Business Rule**: Rule 3
**Suggested Layer**: API
**Note**: Suspected defect D26.

---

### TC-440: Deleting an event while it is being edited
**Category**: Edge Case
**Priority**: P1
**Preconditions**: Own event
**Steps**:
1. Click Edit, then delete the same event from the table
**Expected Results**: The form returns to "+ New Event" and "Update Event" is no longer offered
**Business Rule**: `selectedEvent` state
**Suggested Layer**: E2E
**Note**: Suspected defect D24: the form keeps the deleted event, and saving gives a 404 toast.

---

### TC-441: Partial update through the API
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Own event
**Steps**:
1. Send PUT with only `{ "title": "New" }`
**Expected Results**: Behaviour matches the Swagger docs. It currently returns 400 because all required fields are validated
**Business Rule**: `validateCreateEvent` on PUT; the service itself supports partial data
**Suggested Layer**: API

---

## UI State

### TC-500: Bookings list shows skeleton loading state while fetching
**Category**: UI State
**Priority**: P2
**Preconditions**: `GET /api/bookings` is delayed with `page.route`
**Steps**:
1. Navigate to `/bookings`
**Expected Results**: 5 skeleton cards (`animate-pulse`) show until the data arrives, then they're replaced by real cards
**Business Rule**: `isLoading` branch
**Suggested Layer**: Component / E2E

---

### TC-501: Bookings list shows empty state when user has no bookings
**Category**: UI State
**Priority**: P1
**Preconditions**: User has zero bookings
**Steps**:
1. Navigate to `/bookings`
**Expected Results**: The page shows "No bookings yet", "You haven't booked any events yet. Browse upcoming events and grab your tickets!" and a "Browse Events" button that goes to `/events`
**Business Rule**: `bookings.length === 0` branch
**Suggested Layer**: E2E / Component

---

### TC-502: Booking detail page shows loading spinner while fetching
**Category**: UI State
**Priority**: P3
**Preconditions**: `GET /api/bookings/:id` is delayed
**Steps**:
1. Navigate to `/bookings/:id`
**Expected Results**: A centred large spinner shows until the data arrives
**Business Rule**: `isLoading` branch in `BookingDetailPage`
**Suggested Layer**: Component

---

### TC-503: Cancel booking confirmation dialog appears before deletion
**Category**: UI State
**Priority**: P0
**Preconditions**: User is on a booking detail page (and, separately, on the list)
**Steps**:
1. Click "Cancel Booking"
**Expected Results**: A dialog titled "Cancel this booking?" appears with a "Yes, cancel it" button (`[data-testid="confirm-dialog-yes"]`). On the detail page the description reads "Cancelling {ref} will release {qty} seat(s) back to the event. This cannot be undone." On a list card it reads "This will cancel {ref} and release {qty} seat(s) back to the event. This action cannot be undone."
**Business Rule**: Two-step confirmation
**Suggested Layer**: E2E / Component

---

### TC-504: Cancel booking dialog closed without confirming does NOT cancel
**Category**: UI State
**Priority**: P1
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click "Cancel Booking"
2. Click the dialog's dismiss button
**Expected Results**: The dialog closes, no `DELETE` request is sent, and the booking is still there
**Business Rule**: `onClose` sets `confirm = false`
**Suggested Layer**: E2E

---

### TC-505: Booking detail breadcrumb displays the booking reference
**Category**: UI State
**Priority**: P3
**Preconditions**: A valid booking
**Steps**:
1. Navigate to `/bookings/:id`
**Expected Results**: The breadcrumb reads "My Bookings / {bookingRef}"
**Business Rule**: The breadcrumb uses `booking.bookingRef`
**Suggested Layer**: E2E

---

### TC-506: Cancel booking success from detail page — toast and redirect
**Category**: UI State
**Priority**: P0
**Preconditions**: User confirms a cancellation on the detail page
**Steps**:
1. Confirm in the dialog
**Expected Results**: The toast "Booking cancelled successfully" appears and the user is redirected to `/bookings`. The list-card variant is in TC-008
**Business Rule**: `onSuccess` in `BookingDetailPage.handleCancel`
**Suggested Layer**: E2E

---

### TC-507: "Clear all bookings" shows "Clearing…" while in progress
**Category**: UI State
**Priority**: P3
**Preconditions**: User has bookings; `DELETE /api/bookings` is delayed
**Steps**:
1. Click "Clear all bookings" and accept the confirm dialog
**Expected Results**: While the request is running, the link reads "Clearing…" and is disabled. Afterwards it goes back to "Clear all bookings"
**Business Rule**: `clearing` state
**Suggested Layer**: Component / E2E

---

### TC-508: Refund eligibility — button hidden after the check starts
**Category**: UI State
**Priority**: P2
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click "Check eligibility for refund?"
**Expected Results**: The button disappears straight away and the spinner takes its place. After about 4s the result takes the spinner's place. The button doesn't come back, so the check can't be run twice
**Business Rule**: State machine idle → checking → eligible/ineligible
**Suggested Layer**: Component / E2E

---

### TC-509: Booking detail shows "Access Denied" state for 403 errors
**Category**: UI State
**Priority**: P1
**Preconditions**: `GET /api/bookings/:id` returns 403 (a real cross-user request, or mocked)
**Steps**:
1. Navigate to `/bookings/:id`
**Expected Results**: The page shows "Access Denied" and "You are not authorized to view this booking.", not "Booking not found"
**Business Rule**: The frontend branches on `error.status === 403`
**Suggested Layer**: Component (TC-200 covers the full E2E path)

---

### TC-510: Bookings page pagination UI renders when totalPages > 1
**Category**: UI State
**Priority**: P3
**Preconditions**: `GET /api/bookings` is **mocked** to return `pagination.totalPages: 2`. This can't happen with real data: the 9-booking cap is below the UI's page size of 10
**Steps**:
1. Navigate to `/bookings`
2. Click page 2
**Expected Results**: Pagination controls are shown, the URL changes to `?page=2`, and a request is made with `page=2`
**Business Rule**: `Pagination` is driven by `pagination` from the API
**Suggested Layer**: Component

---

### TC-511: Dismissing the "Clear all" confirm dialog makes no changes
**Category**: UI State
**Priority**: P1
**Preconditions**: User has bookings
**Steps**:
1. Register `page.once('dialog', d => d.dismiss())`
2. Click "Clear all bookings"
**Expected Results**: No `DELETE /api/bookings` request is sent and all bookings are still listed
**Business Rule**: `if (!confirm(...)) return;`
**Suggested Layer**: E2E

---

### TC-512: Seat counts update on the event page after cancelling
**Category**: UI State
**Priority**: P1
**Preconditions**: User booked event X with quantity 2 and has viewed X's page (so it's cached)
**Steps**:
1. Cancel the booking from `/bookings`
2. Go to `/events/:X` using in-app navigation, not a full reload
**Expected Results**: The available seats shown have gone up by 2
**Business Rule**: `useCancelBooking` invalidates `['events']`
**Suggested Layer**: E2E

---

### TC-513: Seat counts update on the event page after "Clear all"
**Category**: UI State
**Priority**: P2
**Preconditions**: As in TC-512, but using clear all
**Steps**:
1. Clear all bookings from the UI
2. Go to `/events/:X` using in-app navigation
**Expected Results**: The seats shown reflect the cleared bookings
**Business Rule**: Consistency with the cancel flow
**Suggested Layer**: E2E
**Note**: Suspected defect D5. Clear all only calls `refetch()` for bookings, so cached event data may be stale until it's refetched.

---

### TC-514: Ticket count pluralisation on booking card
**Category**: UI State
**Priority**: P3
**Preconditions**: Bookings with quantity 1 and quantity 3
**Steps**:
1. Open `/bookings`
**Expected Results**: The cards read "1 ticket" and "3 tickets"
**Business Rule**: `BookingCard` pluralisation
**Suggested Layer**: Component

---

### TC-515: Retry button on error state reloads bookings
**Category**: UI State
**Priority**: P2
**Preconditions**: The first `GET /api/bookings` is mocked to fail and later calls succeed
**Steps**:
1. Open `/bookings` and see the error state
2. Click "Retry"
**Expected Results**: The bookings list is shown
**Business Rule**: `refetch()` on Retry
**Suggested Layer**: Component / E2E

---

### TC-516: Browser Back to a cancelled booking shows "Booking not found"
**Category**: UI State
**Priority**: P2
**Preconditions**: User is on `/bookings/:id`
**Steps**:
1. Cancel the booking (redirects to `/bookings`)
2. Press browser Back
**Expected Results**: The page shows "Booking not found" and the cancelled booking's details aren't shown
**Business Rule**: Not-found branch; the deleted booking returns 404
**Suggested Layer**: E2E

---

### TC-517: Password rules update while typing
**Category**: UI State
**Priority**: P1
**Preconditions**: On `/register`
**Steps**:
1. Type `a`, `aA`, `aA1`, `aA1!`, then reach 8 characters
**Expected Results**: Each of the four rules turns green as soon as it is met
**Business Rule**: `PASSWORD_RULES`
**Suggested Layer**: Component

---

### TC-518: Submit buttons show progress
**Category**: UI State
**Priority**: P2
**Preconditions**: Slow auth API
**Steps**:
1. Submit login
2. Submit registration
**Expected Results**: The buttons read "Signing in…" and "Creating account…" and are disabled until the response
**Business Rule**: `loading` state
**Suggested Layer**: Component

---

### TC-519: Demo account warning on failed login
**Category**: UI State
**Priority**: P2
**Preconditions**: Demo email (see `DEMO_EMAILS`)
**Steps**:
1. Log in with a wrong password
**Expected Results**: An amber warning with a "Sign up now" link appears instead of a toast
**Business Rule**: `DEMO_EMAILS` in the login page
**Suggested Layer**: Component

---

### TC-520: Explore links follow the feature flag
**Category**: UI State
**Priority**: P2
**Preconditions**: Mock `/api/config`
**Steps**:
1. Load `/login` with `showExploreLinks` true, then false, then a failed request
**Expected Results**: Links show only when true; a failure hides them without breaking login
**Business Rule**: `SHOW_EXPLORE_LINKS`
**Suggested Layer**: Component

---

### TC-521: Login after opening a deep link
**Category**: UI State
**Priority**: P2
**Preconditions**: Logged out
**Steps**:
1. Open `/bookings`
2. Log in when redirected
**Expected Results**: Decide the expected behaviour: the user currently lands on `/`, not `/bookings`
**Business Rule**: `router.push("/")` after login
**Suggested Layer**: E2E

---

### TC-522: Events list shows loading placeholders
**Category**: UI State
**Priority**: P2
**Preconditions**: Slow events API
**Steps**:
1. Open `/events`
**Expected Results**: 12 placeholders are shown, then replaced by cards
**Business Rule**: `EventCardSkeleton`
**Suggested Layer**: Component

---

### TC-523: Empty results state
**Category**: UI State
**Priority**: P2
**Preconditions**: Logged in
**Steps**:
1. Filter so that nothing matches
**Expected Results**: "No events found" and "Try adjusting your filters or search terms…" are shown
**Business Rule**: Empty state in `EventsContent`
**Suggested Layer**: Component

---

### TC-524: Sold-out event display
**Category**: UI State
**Priority**: P1
**Preconditions**: Event with 0 seats available
**Steps**:
1. View the card
2. Open the event page
**Expected Results**: The card shows "SOLD OUT" and an inactive "Sold Out" link. The page shows "SOLD OUT" and the submit button is disabled and reads "Sold Out"
**Business Rule**: `EventCard`; `soldOut` in `BookingForm`
**Suggested Layer**: Component / E2E

---

### TC-525: Low-seat wording and colour
**Category**: UI State
**Priority**: P2
**Preconditions**: Events with 11, 10 and 1 seats available
**Steps**:
1. View the cards
**Expected Results**: "11 seats available" (green), "10 seats left!" (amber) and "1 seat left!" (amber)
**Business Rule**: `SeatsIndicator`
**Suggested Layer**: Component

---

### TC-526: Price format is the same on every page
**Category**: UI State
**Priority**: P3
**Preconditions**: Event priced 150000
**Steps**:
1. Compare the card with the detail page
**Expected Results**: Both show $150,000
**Business Rule**: Consistent currency format
**Suggested Layer**: Component
**Note**: Suspected defect D19: the card uses `en-IN` and shows $1,50,000.

---

### TC-527: Cancelling an edit clears the form
**Category**: UI State
**Priority**: P1
**Preconditions**: Editing an event
**Steps**:
1. Change a field
2. Click "Cancel edit"
**Expected Results**: The form is empty, the heading is "+ New Event" and nothing was saved
**Business Rule**: `clearEdit`
**Suggested Layer**: Component

---

### TC-528: Dismissing the delete dialog keeps the event
**Category**: UI State
**Priority**: P1
**Preconditions**: Own event
**Steps**:
1. Click Delete, then Cancel
2. Repeat with Escape and a backdrop click
**Expected Results**: The dialog closes each time, no DELETE is sent and the row remains
**Business Rule**: `ConfirmDialog`; `Modal`
**Suggested Layer**: Component

---

### TC-529: Deleted event disappears from cached pages
**Category**: UI State
**Priority**: P2
**Preconditions**: User has viewed `/bookings` and has a booking on own event
**Steps**:
1. Delete the event
2. Go to My Bookings using the navbar
**Expected Results**: The booking is gone without a manual reload
**Business Rule**: Cascade delete
**Suggested Layer**: E2E
**Note**: `useDeleteEvent` refreshes only events, so bookings may be stale for up to 30 s.

---

### TC-530: Admin bookings shows only the caller's bookings
**Category**: UI State
**Priority**: P1
**Preconditions**: Users A and B both have bookings
**Steps**:
1. Log in as A and open `/admin/bookings`
**Expected Results**: Only A's bookings and total are shown, despite the "admin" name
**Business Rule**: Rule 2; the app has no admin role
**Suggested Layer**: E2E / API

---

### TC-531: Status filter
**Category**: UI State
**Priority**: P2
**Preconditions**: User has bookings and has cancelled one
**Steps**:
1. Filter by Confirmed
2. Filter by Cancelled
**Expected Results**: Confirmed lists the active bookings. Cancelled shows "No bookings found", because cancelling deletes the record
**Business Rule**: Booking status is always "confirmed"
**Suggested Layer**: E2E
**Note**: Confirm whether the Cancelled option should exist.

---

### TC-532: Admin bookings loading, empty and error states
**Category**: UI State
**Priority**: P2
**Preconditions**: Mock slow, empty and failed responses
**Steps**:
1. Open `/admin/bookings` for each
**Expected Results**: Spinner; "No bookings found"; "Couldn't load bookings" with a working Retry
**Business Rule**: `AdminBookingsPage`
**Suggested Layer**: Component

---

### TC-533: Mobile menu
**Category**: UI State
**Priority**: P2
**Preconditions**: Viewport 375 px wide; logged in
**Steps**:
1. Open the menu, go to Events, reopen it and log out
**Expected Results**: All links work, the menu closes after each choice and only the current page is highlighted
**Business Rule**: `Navbar` mobile drawer
**Suggested Layer**: E2E
**Note**: Suspected defect D22: Home is always highlighted because every path starts with `/`.

---

### TC-534: Home page handles failed or empty event data
**Category**: UI State
**Priority**: P2
**Preconditions**: Mock `GET /api/events` to fail, then return an empty list
**Steps**:
1. Open `/`
**Expected Results**: A message is shown in the Featured Events section
**Business Rule**: Consistency with `/events`
**Suggested Layer**: Component
**Note**: Suspected defect D21: the section is blank.

---

### TC-535: Admin menu closes on an outside click
**Category**: UI State
**Priority**: P3
**Preconditions**: Desktop
**Steps**:
1. Open Admin and click elsewhere
**Expected Results**: The menu closes
**Business Rule**: `handleClick` in `Navbar`
**Suggested Layer**: Component

---

### TC-536: Form fields are reachable by label
**Category**: UI State
**Priority**: P2
**Preconditions**: None
**Steps**:
1. Check every input on login, register, booking and event forms with an accessibility checker
**Expected Results**: Every input has an associated label
**Business Rule**: WCAG 2.1, 1.3.1 and 4.1.2
**Suggested Layer**: Component
**Note**: Suspected defect D25: labels on the register page and the event Description aren't linked to their inputs.
