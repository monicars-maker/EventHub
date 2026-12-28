# EventHub — Booking Management Test Scenarios

Generated: 2026-03-06 · Revised: 2026-12-22 (checked against current `backend/src/services/bookingService.js`, `bookingRepository.js`, `bookingValidator.js`, `frontend/app/bookings/**`, `components/bookings/BookingCard.jsx`)
Scope: Booking Management (Flow 4: view, cancel, clear all, refund eligibility), plus the booking rules that drive it (FIFO pruning, seat accounting, booking ref, validation, sandbox isolation)

IDs TC-001…TC-510 are unchanged from the previous revision because `docs/test-strategy.md` references them. New scenarios use the next free numbers in each range.

---

## Suspected Defects Found While Reviewing the Code

These were found by reading the code, not by running it. The scenarios listed should confirm or rule out each one.

| # | Suspected defect | Where | Scenarios |
|---|---|---|---|
| D1 | **"Clear all bookings" in the UI sends no JWT.** `app/bookings/page.tsx` calls `bookingsApi.clearAll()` from `lib/api/bookings.ts`, which uses the fetch-based `lib/api/client.ts`. That client never adds the `Authorization` header, so `DELETE /api/bookings` should return 401 and nothing gets cleared. | `frontend/lib/api/client.ts`, `frontend/app/bookings/page.tsx` | TC-004, TC-309, TC-406 |
| D2 | **Clear-all failures are silent.** `handleClearAll` has `try/finally` with no `catch`, so the error is unhandled, no toast is shown and the list isn't refreshed. | `frontend/app/bookings/page.tsx` | TC-309 |
| D3 | **The same-event FIFO fallback changes the shared seat count.** `decrementSeats` updates the event row itself. For a static (seeded) event, that lowers the seat count every user sees, which breaks sandbox isolation. | `bookingService.createBooking` | TC-208 |
| D4 | **Phone validation counts characters, not digits.** `isLength({min:10})` plus the regex `[0-9+\-\s()]` accepts values like `----------` or `(((   )))+`. | `bookingValidator.js` | TC-409 |
| D5 | **Clear all doesn't refresh event seat counts.** It only refetches bookings. Unlike cancel, it doesn't invalidate the `['events']` query, so seat counts shown on event pages can be stale. | `frontend/app/bookings/page.tsx` | TC-513 |
| D6 | **A non-numeric booking ID likely returns 500.** `Number('abc')` gives `NaN`, which reaches Prisma, and the error handler doesn't map that error to 400 or 404. | `bookingRepository.findByIdOnly` | TC-310 |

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
**Note**: Expected to fail at the moment because of suspected defect D1 (no auth header, so 401). Assert the outcome described in the spec so the test exposes the defect.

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
**Preconditions**: User has bookings; `DELETE /api/bookings` fails (currently happens on its own because of D1, or can be mocked to 500)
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
**Suggested Layer**: API (E2E is blocked by D1)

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
**Preconditions**: As in TC-512, but using clear all (via API workaround or after D1 is fixed)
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
