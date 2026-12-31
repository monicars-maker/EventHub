import { test, expect } from '@playwright/test';

// Event browsing scenarios from docs/test-scenarios.md: TC-015, TC-016, TC-017, TC-018,
// TC-120, TC-324, TC-336, TC-523, TC-524 and TC-525.
//
// Read-only: nothing is booked, created or deleted. States that depend on seat counts,
// the number of events or a failing API are mocked.

const USER_EMAIL    = process.env.TEST_USER_EMAIL;
const USER_PASSWORD = process.env.TEST_USER_PASSWORD;

// Static events from backend/prisma/seed.js, always visible to every user
const FESTIVAL   = { title: 'Dilli Diwali Mela', location: 'Pragati Maidan Exhibition Grounds, Delhi', price: '$300' };
const CONCERT    = { title: 'Hollywood Monsoon Night — Los Angeles' };
const CONFERENCE = { title: 'World Tech Summit' };

// ── Helpers ────────────────────────────────────────────────────────────────────

async function login(page) {
  await page.goto('/login');
  await page.getByPlaceholder('you@email.com').fill(USER_EMAIL);
  await page.getByLabel('Password').fill(USER_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByTestId('user-email-display')).toHaveText(USER_EMAIL);
}

const eventCard      = (page, title) => page.getByTestId('event-card').filter({ hasText: title });
const searchInput    = (page) => page.getByPlaceholder('Search events, venues…');
const categoryFilter = (page) => page.getByRole('combobox').filter({ hasText: 'All Categories' });
const cityFilter     = (page) => page.getByRole('combobox').filter({ hasText: 'All Cities' });

async function openEvents(page) {
  await page.goto('/events');
  await expect(page.getByTestId('event-card').first()).toBeVisible();
}

function mockEvent(id, overrides = {}) {
  return {
    id,
    title: `Mock Event ${id}`,
    description: 'Mocked event',
    category: 'Workshop',
    venue: 'Mock Hall',
    city: 'Pune',
    eventDate: '2099-01-15T10:00:00.000Z',
    price: '100',
    totalSeats: 100,
    availableSeats: 100,
    imageUrl: null,
    isStatic: false,
    ...overrides,
  };
}

const json = (status, body) => ({
  status,
  headers: { 'Access-Control-Allow-Origin': '*' },
  contentType: 'application/json',
  body: JSON.stringify(body),
});

const eventList = (events) => json(200, {
  success: true,
  data: events,
  pagination: { total: events.length, page: 1, limit: 12, totalPages: 1 },
});

// ── Browse, search and filter ──────────────────────────────────────────────────

test.describe('Browse and filter events', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('TC-015: events list shows the details of each event', async ({ page }) => {
    // -- Step 1: Open the events page --
    await openEvents(page);
    await expect(page.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();

    // -- Step 2: A seeded event shows its category, location and price --
    const card = eventCard(page, FESTIVAL.title);
    await expect(card.getByRole('heading', { name: FESTIVAL.title })).toBeVisible();
    await expect(card.getByText('Festival', { exact: true })).toBeVisible();
    await expect(card.getByText('Featured')).toBeVisible();
    await expect(card.getByText(FESTIVAL.location)).toBeVisible();
    await expect(card.getByText(FESTIVAL.price, { exact: true })).toBeVisible();
    await expect(card.getByTestId('book-now-btn')).toBeVisible();

    // -- Step 3: The title opens the event page --
    await card.getByRole('heading', { name: FESTIVAL.title }).click();
    await expect(page).toHaveURL(/\/events\/\d+$/);
    await expect(page.getByRole('heading', { level: 1, name: FESTIVAL.title })).toBeVisible();
  });

  const SEARCHES = [
    { field: 'title',       term: 'Tech Summit',  match: CONFERENCE, other: FESTIVAL },
    { field: 'venue',       term: 'Pragati',      match: FESTIVAL,   other: CONCERT },
    { field: 'description', term: 'pyrotechnics', match: CONCERT,    other: CONFERENCE },
  ];

  for (const { field, term, match, other } of SEARCHES) {
    test(`TC-016: search finds events by ${field}`, async ({ page }) => {
      // -- Step 1: Both events are listed before searching --
      await openEvents(page);
      await expect(eventCard(page, match.title)).toBeVisible();
      await expect(eventCard(page, other.title)).toBeVisible();

      // -- Step 2: Search for the term --
      await searchInput(page).fill(term);
      await expect.poll(() => new URL(page.url()).searchParams.get('search')).toBe(term);

      // -- Step 3: Only the matching event is still listed --
      await expect(eventCard(page, other.title)).toHaveCount(0);
      await expect(eventCard(page, match.title)).toBeVisible();
    });
  }

  test('TC-017: category filter lists only events in that category', async ({ page }) => {
    // -- Step 1: Filter by Concert --
    await openEvents(page);
    await categoryFilter(page).selectOption('Concert');
    await expect(page).toHaveURL(/category=Concert/);

    // -- Step 2: Every listed event is a concert --
    await expect(eventCard(page, FESTIVAL.title)).toHaveCount(0);
    await expect(eventCard(page, CONCERT.title)).toBeVisible();
    const concertBadge = page.getByText('Concert', { exact: true });
    await expect(page.getByTestId('event-card').filter({ hasNot: concertBadge })).toHaveCount(0);
  });

  test('TC-017: city filter lists only events in that city', async ({ page }) => {
    // -- Step 1: Filter by Delhi --
    await openEvents(page);
    await cityFilter(page).selectOption('Delhi');
    await expect(page).toHaveURL(/city=Delhi/);

    // -- Step 2: Every listed event is in Delhi --
    await expect(eventCard(page, CONCERT.title)).toHaveCount(0);
    await expect(eventCard(page, FESTIVAL.title)).toBeVisible();
    await expect(page.getByTestId('event-card').filter({ hasNotText: ', Delhi' })).toHaveCount(0);
  });

  test('TC-018, TC-523: filters combine, and clearing them restores the list', async ({ page }) => {
    // -- Step 1: Apply search, category and city together --
    await openEvents(page);
    const initialCount = await page.getByTestId('event-card').count();
    await searchInput(page).fill('Diwali');
    await expect(page).toHaveURL(/search=Diwali/);
    await categoryFilter(page).selectOption('Festival');
    await expect(page).toHaveURL(/category=Festival/);
    await cityFilter(page).selectOption('Delhi');
    await expect(page).toHaveURL(/search=Diwali&category=Festival&city=Delhi/);
    await expect(eventCard(page, CONFERENCE.title)).toHaveCount(0);
    await expect(eventCard(page, FESTIVAL.title)).toBeVisible();

    // -- Step 2: Change one filter so nothing matches all three --
    await categoryFilter(page).selectOption('Concert');
    await expect(page.getByRole('heading', { name: 'No events found' })).toBeVisible();
    await expect(page.getByText('Try adjusting your filters or search terms')).toBeVisible();

    // -- Step 3: Clear the filters --
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByTestId('event-card')).toHaveCount(initialCount);
    await expect(searchInput(page)).toHaveValue('');
    await expect(categoryFilter(page)).toHaveValue('');
    await expect(cityFilter(page)).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0);
  });

  test('TC-324: an event that does not exist shows "Event not found"', async ({ page }) => {
    // -- Step 1: Open an event ID that does not exist --
    await page.goto('/events/99999999');

    // -- Step 2: The not-found state links back to the list --
    await expect(page.getByRole('heading', { name: 'Event not found' })).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: 'Browse Events' }).click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(page.getByTestId('event-card').first()).toBeVisible();
  });
});

// ── Mocked list states ─────────────────────────────────────────────────────────

test.describe('Events list states (mocked API)', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('TC-524, TC-525: cards show seat availability', async ({ page }) => {
    // -- Step 1: List events on each side of the seat thresholds --
    await page.route('**/api/events?**', (route) => route.fulfill(eventList([
      mockEvent(1, { title: 'Eleven Left', availableSeats: 11 }),
      mockEvent(2, { title: 'Ten Left',    availableSeats: 10 }),
      mockEvent(3, { title: 'One Left',    availableSeats: 1 }),
      mockEvent(4, { title: 'Full House',  availableSeats: 0 }),
    ])));
    await openEvents(page);

    // -- Step 2: Available events show the right wording and can be booked --
    await expect(eventCard(page, 'Eleven Left').getByText('11 seats available')).toBeVisible();
    await expect(eventCard(page, 'Ten Left').getByText('10 seats left!')).toBeVisible();
    await expect(eventCard(page, 'One Left').getByText('1 seat left!')).toBeVisible();
    await expect(eventCard(page, 'One Left').getByTestId('book-now-btn')).toHaveText('Book Now');

    // -- Step 3: The sold-out event cannot be booked --
    const soldOutButton = eventCard(page, 'Full House').getByTestId('book-now-btn');
    await expect(soldOutButton).toHaveText('Sold Out');
    await expect(soldOutButton).toHaveAttribute('aria-disabled', 'true');
  });

  for (const { count, shown } of [{ count: 5, shown: false }, { count: 6, shown: true }]) {
    test(`TC-120: sandbox banner is ${shown ? 'shown' : 'hidden'} with ${count} events`, async ({ page }) => {
      // -- Step 1: List the given number of events --
      const events = Array.from({ length: count }, (_, i) => mockEvent(i + 1));
      await page.route('**/api/events?**', (route) => route.fulfill(eventList(events)));
      await openEvents(page);
      await expect(page.getByTestId('event-card')).toHaveCount(count);

      // -- Step 2: The banner appears only above 5 events --
      const banner = page.getByText(/sandbox holds up to\s+9 bookings/i);
      if (shown) {
        await expect(banner).toBeVisible();
        await expect(banner).toContainText('6 custom events');
      } else {
        await expect(banner).toHaveCount(0);
      }
    });
  }

  test('TC-336: a failed request shows an error, and Retry loads the events', async ({ page }) => {
    // -- Step 1: Open the page while the API is failing --
    let apiFails = true;
    await page.route('**/api/events?**', (route) => route.fulfill(
      apiFails
        ? json(500, { success: false, error: 'Internal server error' })
        : eventList([mockEvent(1, { title: 'Recovered Event' })]),
    ));
    await page.goto('/events');
    await expect(page.getByRole('heading', { name: "Couldn't load events" })).toBeVisible();
    await expect(page.getByTestId('event-card')).toHaveCount(0);

    // -- Step 2: Retry once the API works again --
    apiFails = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(eventCard(page, 'Recovered Event')).toBeVisible();
    await expect(page.getByRole('heading', { name: "Couldn't load events" })).toHaveCount(0);
  });
});
