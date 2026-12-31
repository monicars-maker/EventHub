import { test, expect } from '@playwright/test';

// Authentication scenarios from docs/test-scenarios.md: TC-012, TC-013, TC-014, TC-212,
// TC-317, TC-318, TC-319, TC-320, TC-321 and TC-519.
//
// None of these create accounts, events or bookings, so they are safe on the hosted site.

const USER_EMAIL    = process.env.TEST_USER_EMAIL;
const USER_PASSWORD = process.env.TEST_USER_PASSWORD;

// Meets every rule on the register page; not the password of any account
const STRONG_PASSWORD = 'Example#Pass1';

// Demo account the login page recognises (DEMO_EMAILS in frontend/app/login/page.tsx)
const DEMO_EMAIL = 'rahulshetty1@yahoo.com';

// ── Helpers ────────────────────────────────────────────────────────────────────

async function submitLogin(page, email, password) {
  await page.goto('/login');
  await page.getByPlaceholder('you@email.com').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
}

async function login(page) {
  await submitLogin(page, USER_EMAIL, USER_PASSWORD);
  await expect(page.getByTestId('user-email-display')).toHaveText(USER_EMAIL);
}

async function submitRegistration(page, { email, password, confirm }) {
  await page.getByTestId('register-email').fill(email);
  await page.getByTestId('register-password').fill(password);
  await page.getByPlaceholder('Repeat your password').fill(confirm);
  await page.getByTestId('register-btn').click();
}

const storedToken = (page) => page.evaluate(() => localStorage.getItem('eventhub_token'));

/** Records calls to an auth endpoint so a test can assert that none were made. */
function recordAuthCalls(page, endpoint) {
  const calls = [];
  page.on('request', (request) => {
    if (request.url().includes(`/api/auth/${endpoint}`)) calls.push(request.method());
  });
  return calls;
}

// ── Session ────────────────────────────────────────────────────────────────────

test.describe('Login and session', () => {
  test('TC-012: valid credentials log the user in and open Home', async ({ page }) => {
    // -- Step 1: Log in --
    await login(page);

    // -- Step 2: Home is shown and a token is stored --
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('link', { name: 'Browse Events →' })).toBeVisible();
    expect(await storedToken(page)).toBeTruthy();
  });

  test('TC-013: logout removes the token and protects pages again', async ({ page }) => {
    // -- Step 1: Log in --
    await login(page);

    // -- Step 2: Log out --
    await page.getByTestId('logout-btn').click();
    await expect(page).toHaveURL('/login');
    expect(await storedToken(page)).toBeNull();

    // -- Step 3: A protected page now redirects to login --
    await page.goto('/bookings');
    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to EventHub' })).toBeVisible();
  });

  test('TC-014: session survives a page reload', async ({ page }) => {
    // -- Step 1: Log in and open the events page --
    await login(page);
    await page.goto('/events');
    await expect(page.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();

    // -- Step 2: Reload; the stored token is validated by the API --
    const meResponse = page.waitForResponse(
      (r) => r.url().includes('/api/auth/me') && r.request().method() === 'GET',
    );
    await page.reload();
    expect((await meResponse).status()).toBe(200);

    // -- Step 3: The user is still logged in on the same page --
    await expect(page).toHaveURL(/\/events/);
    await expect(page.getByTestId('user-email-display')).toHaveText(USER_EMAIL);
    await expect(page.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();
  });
});

// ── Route protection ───────────────────────────────────────────────────────────

test.describe('Anonymous access', () => {
  const PROTECTED_PATHS = [
    '/', '/events', '/events/1', '/bookings', '/bookings/1', '/admin/events', '/admin/bookings',
  ];

  for (const path of PROTECTED_PATHS) {
    test(`TC-212: ${path} redirects an anonymous user to login`, async ({ page }) => {
      // -- Step 1: Open the page without logging in --
      await page.goto(path);

      // -- Step 2: The login page is shown and the app navigation is not --
      await expect(page).toHaveURL('/login');
      await expect(page.getByRole('heading', { name: 'Sign in to EventHub' })).toBeVisible();
      await expect(page.getByTestId('nav-bookings')).toHaveCount(0);
    });
  }
});

// ── Login errors ───────────────────────────────────────────────────────────────

test.describe('Login errors', () => {
  test('TC-317: invalid credentials show an error and store no token', async ({ page }) => {
    // -- Step 1: Submit an unregistered, non-demo email --
    await submitLogin(page, `no-account-${Date.now()}@example.com`, 'wrong-password');

    // -- Step 2: The error is shown and the user stays logged out --
    await expect(page.getByText('Invalid email or password')).toBeVisible();
    await expect(page).toHaveURL('/login');
    expect(await storedToken(page)).toBeNull();
  });

  test('TC-318: login form validates input before calling the API', async ({ page }) => {
    const loginCalls = recordAuthCalls(page, 'login');
    const emailError    = page.getByText('Enter a valid email');
    const passwordError = page.getByText('Password must be at least 6 characters');

    // -- Step 1: Submit the empty form --
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(emailError).toBeVisible();
    await expect(passwordError).toBeVisible();

    // -- Step 2: Submit a malformed email and a 5-character password --
    await submitLogin(page, 'abc', '12345');
    await expect(emailError).toBeVisible();
    await expect(passwordError).toBeVisible();

    // -- Step 3: No login request was sent --
    expect(loginCalls).toEqual([]);
  });

  test('TC-519: failed login with a demo account suggests signing up', async ({ page }) => {
    // -- Step 1: Mock the rejection so the shared demo account gets no real failed logins --
    await page.route('**/api/auth/login', (route) => route.fulfill({
      status: 400,
      headers: { 'Access-Control-Allow-Origin': '*' },
      contentType: 'application/json',
      body: JSON.stringify({ success: false, error: 'Invalid email or password' }),
    }));

    // -- Step 2: Log in with the demo email --
    await submitLogin(page, DEMO_EMAIL, 'wrong-password');

    // -- Step 3: The sign-up hint replaces the generic error --
    await expect(page.getByText("Looks like you're using sample test credentials!")).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign up now' })).toHaveAttribute('href', '/register');
    await expect(page.getByText('Invalid email or password')).toHaveCount(0);
  });
});

// ── Registration errors ────────────────────────────────────────────────────────

test.describe('Registration errors', () => {
  test('TC-319: an email that is already registered is rejected', async ({ page }) => {
    // -- Step 1: Register with the existing test account's email --
    await page.goto('/register');
    await submitRegistration(page, {
      email: USER_EMAIL, password: STRONG_PASSWORD, confirm: STRONG_PASSWORD,
    });

    // -- Step 2: The error is shown and no session starts --
    await expect(page.getByText('Email already registered')).toBeVisible();
    await expect(page).toHaveURL('/register');
    expect(await storedToken(page)).toBeNull();
  });

  const WEAK_PASSWORDS = [
    { missing: 'length',           password: 'Ab1#xyz' },
    { missing: 'uppercase letter', password: 'example#pass1' },
    { missing: 'number',           password: 'Example#Pass' },
    { missing: 'special character', password: 'ExamplePass1' },
  ];

  for (const { missing, password } of WEAK_PASSWORDS) {
    test(`TC-320: password that fails the ${missing} rule is rejected`, async ({ page }) => {
      const registerCalls = recordAuthCalls(page, 'register');

      // -- Step 1: Submit a password that breaks exactly one rule --
      await page.goto('/register');
      await submitRegistration(page, {
        email: `weak-${Date.now()}@example.com`, password, confirm: password,
      });

      // -- Step 2: The error is shown and no request was sent --
      await expect(page.getByText('Password does not meet the requirements below')).toBeVisible();
      expect(registerCalls).toEqual([]);
    });
  }

  test('TC-321: mismatched passwords are rejected', async ({ page }) => {
    const registerCalls = recordAuthCalls(page, 'register');

    // -- Step 1: Submit two different strong passwords --
    await page.goto('/register');
    await submitRegistration(page, {
      email: `mismatch-${Date.now()}@example.com`,
      password: STRONG_PASSWORD,
      confirm: `${STRONG_PASSWORD}x`,
    });

    // -- Step 2: The error is shown and no request was sent --
    await expect(page.getByText('Passwords do not match')).toBeVisible();
    expect(registerCalls).toEqual([]);
  });
});
