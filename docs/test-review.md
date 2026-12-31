# Playwright Test Review

**Date**: 2026-12-31
**Scope**: all `tests/*.spec.js` (3 files, 10 tests)
**Method**: AI-generated review by code reading only. The suite was **not run**. Findings should be checked by a team member before they are acted on.

"§" refers to sections of `.claude/skills/playwright-best-practices/SKILL.md`. Line numbers are as of the review date.

## Summary

| File | Score | Important | Suggestions |
|---|---|---|---|
| `booking-access.spec.js` | 9/10 | 0 | 2 |
| `booking-lifecycle.spec.js` | 7/10 | 3 | 3 |
| `booking-management.spec.js` | 6.5/10 | 3 | 3 |

There are no critical issues. Every locator exists in the frontend source, and there is no `waitForTimeout`, `test.only` or hardcoded credential.

---

## 1. `booking-access.spec.js`: 9/10

### What's Good
- Read-only and self-contained, with clear step comments.
- TC-300 also checks that "Access Denied" is absent, so it separates 404 from 403.
- TC-210 registers `waitForResponse` before navigating, which avoids a race.
- TC-203 checks the exact response body, and it matches `authMiddleware`.

### Issues Found

**[SUGGESTION] Line 48: possible flake reading the token after the redirect (§9)**

On a 401, `AuthGuard` does a client-side redirect and `client.js` also does a full page load to `/login`. The URL check can pass on the first redirect, and the second can then interrupt `evaluate`.

```js
await expect(async () => {
  expect(await page.evaluate(() => localStorage.getItem('eventhub_token'))).toBeNull();
}).toPass({ timeout: 5_000 });
```

**[SUGGESTION] Lines 9-16: `login()` is copied into all three specs (§5, POM)**

Move it to a new `tests/pages/LoginPage.js`.

---

## 2. `booking-lifecycle.spec.js`: 7/10

### What's Good
- Cancels its own booking and falls back to API cleanup on failure.
- Skips at 9 bookings, so it never triggers FIFO pruning.
- Verifies price, seats, ref, refund and cancellation with real values.
- The refund check has an explicit timeout for the 4s spinner.

### Issues Found

**[IMPORTANT] Line 55: the "bookable" filter also matches sold-out events (§3)**

```js
.filter({ has: page.getByTestId('book-now-btn') })
```

`EventCard.jsx:108-120` renders that test ID on sold-out cards too, with the text "Sold Out" and `pointer-events-none`. If the first event is sold out, the click times out. A saved failure snapshot shows a hosted event at 8 / 10000 seats, so this is a realistic risk.

```js
.filter({ has: page.getByTestId('book-now-btn').filter({ hasText: 'Book Now' }) })
```

This test also needs at least 2 seats, so an event with 1 seat left would still fail at line 66.

**[IMPORTANT] Lines 89-91: the "known defect" comment is out of date (§4)**

`useCreateBooking` now invalidates `['event']`, so the defect is fixed in this repo. Remove the comment and use a normal assertion:

```js
await expect(page.getByText(expected)).toBeVisible();
```

If the hosted site does not have the fix yet (not confirmed), runs against it will fail here until it is deployed.

**[IMPORTANT] Lines 64 and 117: `.locator('..')` is XPath (§2, NEVER Use)**

Best fix: add test IDs such as `event-price` and `total-paid`. Without changing the source:

```js
page.locator('div').filter({ has: page.getByText('Total Paid', { exact: true }) }).last()
```

**[SUGGESTION] Lines 76 and 78: higher-priority locators exist (§2)**

Use `getByTestId('customer-email')` and `getByRole('button', { name: 'Confirm Booking' })`.

**[SUGGESTION] Lines 156-167: cleanup can fail silently (§11, shared state)**

The `DELETE` response is never checked. If the confirmation card doesn't render, `bookingRef` is null and the booking is left behind. Capture the ID from the `POST /bookings` response, and move cleanup to `afterEach` so it also gets time to run after a timeout.

**[SUGGESTION] Lines 3-4 and 87: scenario IDs overstate coverage (§5, descriptive names)**

TC-110 needs a second user to prove isolation. TC-512 is about seats after cancelling, not after booking.

---

## 3. `booking-management.spec.js`: 6.5/10

### What's Good
- Each test creates its own data, and the `bookEvent` and `clearBookings` helpers are documented.
- Cards are filtered by booking ref, not position.
- TC-003 covers dialog, redirect, toast and removal.
- TC-102 checks the full ref format.

### Issues Found

**[IMPORTANT] Lines 26-28 and 127-129: same sold-out filter problem (§3)**

All six tests depend on it, so one sold-out first event fails the whole file. The comment on line 25 is also wrong. Use the same fix as lifecycle line 55.

**[IMPORTANT] Line 101: the breadcrumb check doesn't check the breadcrumb (§4, §2)**

```js
await expect(page.locator('span.font-mono.font-bold').first()).toContainText(bookingRef);
```

This matches the header badge (`frontend/app/bookings/[id]/page.tsx:157`). The breadcrumb (line 150) has no `font-bold`, so the test passes even if the breadcrumb is missing.

```js
await expect(page.locator('nav').getByText(bookingRef)).toBeVisible();
```

**[IMPORTANT] Lines 125-143: TC-006 duplicates `bookEvent()` (§5, reusable helpers)**

The helper already ends on the confirmation card:

```js
const { bookingRef } = await bookEvent(page);
```

**[SUGGESTION] Lines 57-58: `isVisible()` doesn't wait (§9)**

It runs while the list is still loading, so the early return rarely fires. It is harmless because the clear button is always shown. Wait for a card or the empty state first, as lifecycle line 44 does.

**[SUGGESTION] Lines 40, 116, 135, 187, 190: IDs used where test IDs exist (§2)**

Use `customer-email`, `check-refund-btn` and `confirm-dialog-yes`. Lines 42 and 137 can use the "Confirm Booking" role.

**[SUGGESTION] Lines 88 and 205: tests cover less than their scenarios (§11, assert outcomes)**

TC-002 says "all sections" but skips "Booking Information" and most field values. TC-004 specifies at least two bookings but creates one.

---

## Recommended Fixes, in priority order

1. Fix the sold-out filter (lifecycle 55, management 26 and 127).
2. Fix the breadcrumb assertion (management 101).
3. Replace the outdated soft assertion (lifecycle 89-91).
4. Remove the XPath parent lookups (lifecycle 64 and 117).
5. Reuse `bookEvent()` in TC-006 and share `login()` across specs.
6. Make lifecycle cleanup reliable.
7. Apply the remaining locator and coverage suggestions.

## Related Documentation Errors

- **`docs/test-scenarios.md`, defect D1** looks wrong. It says "Clear all" sends no JWT, but Next resolves `./client` to `client.js` before `client.ts`, and `client.js` attaches the token. TC-004 should therefore pass, not fail as its note says.
- **`.claude/skills/eventhub-domain/ui-selectors.md`** lists `#booking-card` and other raw IDs where test IDs exist.
