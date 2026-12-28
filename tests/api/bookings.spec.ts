import { z } from 'zod';
import type { BookerClient, Booking } from './booker-client';
import { expect, newBooking, test } from './fixtures';

// strictObject also fails if the API returns a field we do not expect.
const BookingSchema = z.strictObject({
  firstname: z.string(),
  lastname: z.string(),
  totalprice: z.number(),
  depositpaid: z.boolean(),
  bookingdates: z.strictObject({ checkin: z.iso.date(), checkout: z.iso.date() }),
  additionalneeds: z.string().optional(),
});

async function expectStored(api: BookerClient, id: number, expected: Booking) {
  const response = await api.get(id);
  expect(response.status(), `GET /booking/${id}`).toBe(200);
  expect(await response.json()).toEqual(expected);
}

test.describe('booking lifecycle', () => {
  test('auth returns a token', async ({ api }) => {
    const response = await api.auth();
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ token: expect.stringMatching(/.+/) });
  });

  test('a created booking can be read back', async ({ api, createBooking }) => {
    const booking = newBooking();
    const id = await createBooking(booking);
    await expectStored(api, id, booking);
  });

  test('update changes every field', async ({ api, token, createBooking }) => {
    const id = await createBooking(newBooking());
    const changed: Booking = {
      firstname: 'Updated',
      lastname: 'Changed',
      totalprice: 456,
      depositpaid: false,
      bookingdates: { checkin: '2027-01-05', checkout: '2027-01-09' },
      additionalneeds: 'Late checkout',
    };
    const response = await api.update(id, changed, token);
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual(changed);
    await expectStored(api, id, changed);
  });

  test('a deleted booking is gone', async ({ api, token, createBooking }) => {
    const id = await createBooking(newBooking());
    // 201 Created is odd for a delete, but it is what the API returns (README, B5).
    expect((await api.delete(id, token)).status()).toBe(201);
    expect((await api.get(id)).status()).toBe(404);
  });

  test('a booking matches the schema', async ({ api, createBooking }) => {
    const id = await createBooking(newBooking());
    BookingSchema.parse(await (await api.get(id)).json());
  });
});

test.describe('negative tests', () => {
  for (const [name, badToken] of [['no token', undefined], ['an invalid token', 'not-a-real-token']] as const) {
    test(`update with ${name} is forbidden`, async ({ api, createBooking }) => {
      const booking = newBooking();
      const id = await createBooking(booking);
      const response = await api.update(id, { ...booking, firstname: 'Hacker' }, badToken);
      expect(response.status()).toBe(403);
      await expectStored(api, id, booking);
    });
  }

  test('delete without a token is forbidden', async ({ api, createBooking }) => {
    const booking = newBooking();
    const id = await createBooking(booking);
    expect((await api.delete(id)).status()).toBe(403);
    await expectStored(api, id, booking);
  });

  test('a non-existent booking returns 404', async ({ api }) => {
    expect((await api.get(999999999)).status()).toBe(404);
  });
});

// These record today's wrong behaviour. A failure here means the API changed,
// so re-check the matching bug report in the README.
test.describe('known API bugs', () => {
  test('B1: a missing required field returns 500', async ({ api }) => {
    const { firstname, ...withoutFirstname } = newBooking();
    expect((await api.create(withoutFirstname)).status()).toBe(500);
  });

  test('B2: a wrong password returns 200', async ({ api }) => {
    const response = await api.auth('admin', 'wrong');
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ reason: 'Bad credentials' });
  });

  test('B3: checkout before checkin is accepted', async ({ api, createBooking }) => {
    const booking = newBooking({ bookingdates: { checkin: '2026-12-22', checkout: '2026-12-20' } });
    await expectStored(api, await createBooking(booking), booking);
  });

  test('B4: a decimal price is truncated', async ({ api, createBooking }) => {
    const booking = newBooking({ totalprice: 123.45 });
    await expectStored(api, await createBooking(booking), { ...booking, totalprice: 123 });
  });
});
