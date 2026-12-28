import { randomUUID } from 'node:crypto';
import { expect, test as base } from '@playwright/test';
import { BookerClient, type Booking } from './booker-client';

type Fixtures = {
  api: BookerClient;
  token: string;
  /** Creates a booking and returns its id. It is deleted after the test, pass or fail. */
  createBooking: (booking: Booking) => Promise<number>;
};

export const test = base.extend<Fixtures>({
  api: async ({ request }, use) => {
    await use(new BookerClient(request));
  },

  token: async ({ api }, use) => {
    const response = await api.auth();
    const { token } = await response.json();
    expect(token, 'POST /auth should return a token').toBeTruthy();
    await use(token);
  },

  createBooking: async ({ api, token }, use) => {
    const ids: number[] = [];
    await use(async (booking) => {
      const response = await api.create(booking);
      expect(response.status(), `create booking: ${await response.text()}`).toBe(200);
      const created = await response.json();
      ids.push(created.bookingid);
      return created.bookingid;
    });
    for (const id of ids) {
      const response = await api.delete(id, token);
      // 405 is what this API returns when the booking is already gone.
      expect([201, 405], `cleanup of booking ${id}`).toContain(response.status());
    }
  },
});

/** A valid booking with a unique last name, so runs never collide on the shared API. */
export function newBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    firstname: 'QA',
    lastname: `Test-${randomUUID().slice(0, 8)}`,
    totalprice: 123,
    depositpaid: true,
    bookingdates: { checkin: '2026-12-20', checkout: '2026-12-22' },
    additionalneeds: 'Breakfast',
    ...overrides,
  };
}

export { expect };
