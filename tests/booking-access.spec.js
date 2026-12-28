import { test, expect } from '@playwright/test';

// Read-only scenarios from docs/test-scenarios.md: TC-300, TC-210, TC-203.
// None of these create, cancel or clear bookings.

const USER_EMAIL    = process.env.TEST_USER_EMAIL;
const USER_PASSWORD = process.env.TEST_USER_PASSWORD;

async function login(page) {
  await page.goto('/login');
  await page.getByPlaceholder('you@email.com').fill(USER_EMAIL);
  await page.getByLabel('Password').fill(USER_PASSWORD);
  await page.locator('#login-btn').click();
  // Home page loads after login
  await expect(page.getByRole('link', { name: /Browse Events/i }).first()).toBeVisible();
}

test.describe('Booking access', () => {
  test('TC-300: non-existent booking ID shows "Booking not found"', async ({ page }) => {
    // Step 1: log in
    await login(page);

    // Step 2: open a booking ID that does not exist
    await page.goto('/bookings/99999999');

    // Step 3: the not-found state is shown, not "Access Denied"
    await expect(page.getByText('Booking not found')).toBeVisible();
    await expect(page.getByText("This booking doesn't exist or may have been cancelled.")).toBeVisible();
    await expect(page.getByRole('button', { name: 'View My Bookings' })).toBeVisible();
    await expect(page.getByText('Access Denied')).toHaveCount(0);
  });

  test('TC-210: tampered JWT on /bookings clears the token and redirects to /login', async ({ page }) => {
    // Step 1: log in so a real token exists
    await login(page);
    expect(await page.evaluate(() => localStorage.getItem('eventhub_token'))).toBeTruthy();

    // Step 2: replace the token with an invalid one
    await page.evaluate(() => localStorage.setItem('eventhub_token', 'tampered.invalid.token'));

    // Step 3: open the bookings page; the API rejects the token with 401
    const rejected = page.waitForResponse((r) => r.url().includes('/api/') && r.status() === 401);
    await page.goto('/bookings');
    await rejected;

    // Step 4: the user is sent to /login and the token is removed
    await expect(page).toHaveURL(/\/login/);
    expect(await page.evaluate(() => localStorage.getItem('eventhub_token'))).toBeNull();
  });

  test('TC-203: GET /api/bookings without Authorization returns 401', async ({ page, playwright }) => {
    // Step 1: log in and capture the real bookings API URL the app calls
    await login(page);
    const apiCall = page.waitForResponse((r) => /\/api\/bookings(\?|$)/.test(r.url()) && r.request().method() === 'GET');
    await page.goto('/bookings');
    const bookingsUrl = (await apiCall).url();

    // Step 2: call the same endpoint from a fresh context with no token
    const anon = await playwright.request.newContext();
    const res  = await anon.get(bookingsUrl);

    // Step 3: 401 with the documented body
    expect(res.status()).toBe(401);
    expect(await res.json()).toEqual({ success: false, error: 'Unauthorized' });
    await anon.dispose();
  });
});
