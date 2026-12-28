import { test, expect } from '@playwright/test';

// End-to-end booking lifecycle. Covers TC-006, TC-001, TC-102, TC-106, TC-110,
// TC-002, TC-104, TC-503, TC-414, TC-003/TC-506 and TC-108 from docs/test-scenarios.md.
//
// Self-cleaning: it creates exactly one booking and cancels it. It never uses
// "Clear all bookings", and if a step fails the booking is deleted via the API.

const USER_EMAIL    = process.env.TEST_USER_EMAIL;
const USER_PASSWORD = process.env.TEST_USER_PASSWORD;
const QUANTITY      = 2;

const usd = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

async function login(page) {
  await page.goto('/login');
  await page.getByPlaceholder('you@email.com').fill(USER_EMAIL);
  await page.getByLabel('Password').fill(USER_PASSWORD);
  await page.locator('#login-btn').click();
  await expect(page.getByRole('link', { name: /Browse Events/i }).first()).toBeVisible();
}

async function readSeats(page) {
  const text = await page.getByText(/\d+ \/ \d+ seats/).first().textContent();
  const [, available, total] = text.match(/(\d+) \/ (\d+) seats/);
  return { available: Number(available), total: Number(total) };
}

test('booking lifecycle: book → verify everywhere → refund check → cancel → seats restored', async ({ page }) => {
  test.setTimeout(180_000);

  let apiBase   = null;
  let bookingId = null;
  let cancelled = false;
  let bookingRef = null;

  try {
    await test.step('Log in and record the starting number of bookings', async () => {
      await login(page);
      const listCall = page.waitForResponse((r) => /\/api\/bookings(\?|$)/.test(r.url()) && r.request().method() === 'GET');
      await page.goto('/bookings');
      apiBase = (await listCall).url().replace(/\/bookings.*$/, '');
      await expect(page.getByTestId('booking-card').first().or(page.getByText('No bookings yet'))).toBeVisible();
    });

    const startCount = await page.getByTestId('booking-card').count();
    console.log(`Starting bookings (${startCount}):`, await page.locator('.booking-ref').allTextContents());
    test.skip(startCount >= 9, 'Account already has 9 bookings; a new one would prune the oldest (FIFO).');

    let eventTitle, eventUrl, seatsBefore, price;

    await test.step('Open the first bookable event and read seats and price', async () => {
      await page.goto('/events');
      const card = page.getByTestId('event-card').filter({ has: page.getByTestId('book-now-btn') }).first();
      await expect(card).toBeVisible();
      eventTitle = (await card.locator('h3').textContent()).trim();
      await card.getByTestId('book-now-btn').click();
      await expect(page).toHaveURL(/\/events\/\d+/);
      eventUrl = page.url();

      await expect(page.getByRole('heading', { level: 1, name: eventTitle })).toBeVisible();
      seatsBefore = await readSeats(page);
      const priceText = await page.getByText('Price per ticket').locator('..').textContent();
      price = Number(priceText.replace(/[^0-9.]/g, ''));
      expect(seatsBefore.available).toBeGreaterThanOrEqual(QUANTITY);
      expect(price).toBeGreaterThan(0);
    });

    await test.step(`Book ${QUANTITY} tickets (TC-102, TC-106)`, async () => {
      await page.getByRole('button', { name: '+' }).click();
      await expect(page.locator('#ticket-count')).toHaveText(String(QUANTITY));
      await expect(page.getByText(`${usd(price)} × ${QUANTITY} tickets`)).toBeVisible();

      await page.getByLabel('Full Name').fill('Lifecycle Test');
      await page.locator('#customer-email').fill('lifecycle.test@example.com');
      await page.getByPlaceholder('+91 98765 43210').fill('9876543210');
      await page.locator('.confirm-booking-btn').click();

      const refEl = page.locator('.booking-ref').first();
      await expect(refEl).toBeVisible();
      bookingRef = (await refEl.textContent()).trim();
      const prefix = eventTitle[0].toUpperCase();
      expect(bookingRef).toMatch(new RegExp(`^${prefix}-[A-Z0-9]{6}$`));
    });

    await test.step('Seats on the event page drop by the booked quantity (TC-110, TC-512)', async () => {
      const expected = `${seatsBefore.available - QUANTITY} / ${seatsBefore.total} seats`;
      // Known defect: the detail page caches ['event', id] but booking only invalidates ['events'],
      // so the count shown without a reload stays stale. Soft-assert to record it and continue.
      await expect.soft(page.getByText(expected), 'Seat count should refresh after booking without a reload').toBeVisible();
      // The server-side value must be correct: check in a fresh tab (keeps the confirmation card here)
      const fresh = await page.context().newPage();
      await fresh.goto(eventUrl);
      await expect(fresh.getByText(expected)).toBeVisible();
      await fresh.close();
    });

    await test.step('"View My Bookings" shows the new booking first (TC-006, TC-001)', async () => {
      await page.getByRole('button', { name: 'View My Bookings' }).click();
      await expect(page).toHaveURL(/\/bookings$/);
      const first = page.getByTestId('booking-card').first();
      await expect(first.locator('.booking-ref')).toHaveText(bookingRef);
      await expect(first).toContainText(eventTitle);
      await expect(first).toContainText(`${QUANTITY} tickets`);
      await expect(first).toContainText(usd(price * QUANTITY));
      await expect(page.getByTestId('booking-card')).toHaveCount(startCount + 1);
    });

    await test.step('Booking detail page shows the right data (TC-002)', async () => {
      await page.getByTestId('booking-card').first().getByRole('button', { name: 'View Details' }).click();
      await expect(page).toHaveURL(/\/bookings\/\d+$/);
      bookingId = page.url().match(/\/bookings\/(\d+)$/)[1];

      await expect(page.getByRole('heading', { level: 1, name: eventTitle })).toBeVisible();
      await expect(page.locator('nav').getByText(bookingRef)).toBeVisible();
      await expect(page.getByText('Total Paid').locator('..')).toContainText(usd(price * QUANTITY));
      await expect(page.getByText('Lifecycle Test')).toBeVisible();
      await expect(page.getByText(`#${bookingId}`)).toBeVisible();
    });

    await test.step('Refund check: group booking is not eligible (TC-104, TC-105)', async () => {
      await page.getByTestId('check-refund-btn').click();
      await expect(page.getByTestId('refund-spinner')).toBeVisible();
      await expect(page.getByTestId('refund-result')).toContainText(
        `Not eligible for refund. Group bookings (${QUANTITY} tickets) are non-refundable.`,
        { timeout: 8_000 },
      );
      await expect(page.getByTestId('check-refund-btn')).toHaveCount(0);
    });

    await test.step('Cancel dialog appears, and Escape dismisses it without cancelling (TC-503, TC-414)', async () => {
      await page.getByRole('button', { name: 'Cancel Booking' }).click();
      await expect(page.getByText('Cancel this booking?')).toBeVisible();
      await expect(page.getByText(`Cancelling ${bookingRef} will release ${QUANTITY} seat(s)`)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByText('Cancel this booking?')).toBeHidden();
      await expect(page).toHaveURL(new RegExp(`/bookings/${bookingId}$`));
    });

    await test.step('Confirm cancellation: toast, redirect, booking gone (TC-003, TC-506)', async () => {
      await page.getByRole('button', { name: 'Cancel Booking' }).click();
      await page.getByTestId('confirm-dialog-yes').click();
      await expect(page.getByText('Booking cancelled successfully')).toBeVisible();
      await expect(page).toHaveURL(/\/bookings$/);
      cancelled = true;
      await expect(page.locator('.booking-ref', { hasText: bookingRef })).toHaveCount(0);
      await expect(page.getByTestId('booking-card')).toHaveCount(startCount);
    });

    await test.step('Seats on the event page are restored (TC-108)', async () => {
      await page.goto(eventUrl);
      await expect(page.getByText(`${seatsBefore.available} / ${seatsBefore.total} seats`)).toBeVisible();
    });
  } finally {
    // Clean up if the test failed after the booking was created
    if (!cancelled && apiBase) {
      const token = await page.evaluate(() => localStorage.getItem('eventhub_token')).catch(() => null);
      const auth = { Authorization: `Bearer ${token}` };
      if (token && !bookingId && bookingRef) {
        const res = await page.request.get(`${apiBase}/bookings/ref/${bookingRef}`, { headers: auth });
        if (res.ok()) bookingId = (await res.json()).data.id;
      }
      if (token && bookingId) {
        await page.request.delete(`${apiBase}/bookings/${bookingId}`, { headers: auth });
      }
    }
  }
});
