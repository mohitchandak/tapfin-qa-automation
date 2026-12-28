import type { APIRequestContext } from '@playwright/test';

export type Booking = {
  firstname: string;
  lastname: string;
  totalprice: number;
  depositpaid: boolean;
  bookingdates: { checkin: string; checkout: string };
  additionalneeds: string;
};

/** Thin wrapper: one method per endpoint, no assertions and no retries. */
export class BookerClient {
  constructor(private readonly request: APIRequestContext) {}

  // Public demo credentials from the Restful Booker docs, not secrets.
  auth(username = 'admin', password = 'password123') {
    return this.request.post('/auth', { data: { username, password } });
  }

  // Partial, so negative tests can leave out a required field.
  create(booking: Partial<Booking>) {
    return this.request.post('/booking', { data: booking });
  }

  get(id: number) {
    return this.request.get(`/booking/${id}`);
  }

  update(id: number, booking: Booking, token?: string) {
    return this.request.put(`/booking/${id}`, { data: booking, headers: tokenHeader(token) });
  }

  delete(id: number, token?: string) {
    return this.request.delete(`/booking/${id}`, { headers: tokenHeader(token) });
  }
}

function tokenHeader(token?: string): Record<string, string> {
  return token ? { Cookie: `token=${token}` } : {};
}
