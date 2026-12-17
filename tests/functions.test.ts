import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequestGet as buy } from '../functions/buy';
import { onRequestGet as price } from '../functions/price';

const env = {
  POLAR_ACCESS_TOKEN: 'test-access-token',
  PRICE_LAUNCH_DATE: '2026-11-12',
};

describe('Pages Functions', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-12T00:00:00.000Z'));
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('returns the live quote without allowing it to be cached', async () => {
    const response = await price({ env });

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      price_cents: 500,
      next_price_cents: 600,
      next_change: '2026-12-12T00:00:00.000Z',
    });
  });

  it('creates a Polar checkout with the current price and redirects without caching it', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ url: 'https://checkout.polar.sh/personal-copy' }), {
        status: 201,
      }),
    );

    const response = await buy({ env });

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://checkout.polar.sh/personal-copy');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [endpoint, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(endpoint).toBe('https://api.polar.sh/v1/checkouts/');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      Authorization: 'Bearer test-access-token',
      'Content-Type': 'application/json',
    });

    const payload = JSON.parse(String(init.body));
    expect(payload).toEqual({
      products: ['e9dbd9f1-c71a-49b5-8d08-c345578e178e'],
      prices: {
        'e9dbd9f1-c71a-49b5-8d08-c345578e178e': [
          { amount_type: 'fixed', price_amount: 500, price_currency: 'usd' },
        ],
      },
    });
  });

  it('shows the support page and makes no request when the access token is missing', async () => {
    const response = await buy({ env: { PRICE_LAUNCH_DATE: env.PRICE_LAUNCH_DATE } });

    expect(response.status).toBe(500);
    expect(await response.text()).toContain('support@shukelabs.com');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the support page when Polar rejects the checkout', async () => {
    fetchMock.mockResolvedValue(new Response('upstream failure', { status: 500 }));

    const response = await buy({ env });

    expect(response.status).toBe(502);
    expect(await response.text()).toContain('support@shukelabs.com');
  });

  it('shows the support page when Polar returns a non-HTTPS checkout URL', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ url: 'http://checkout.polar.sh/personal-copy' }), {
        status: 201,
      }),
    );

    const response = await buy({ env });

    expect(response.status).toBe(502);
    expect(await response.text()).toContain('support@shukelabs.com');
  });
});
