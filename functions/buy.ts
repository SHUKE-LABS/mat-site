import {
  POLAR_PRODUCT_ID,
  SUPPORT_EMAIL,
  priceQuote,
} from '../src/config/pricing';

interface PagesEnvironment {
  POLAR_ACCESS_TOKEN?: string;
  PRICE_LAUNCH_DATE?: string;
}

interface BuyRequestContext {
  env: PagesEnvironment;
}

interface CheckoutResponse {
  url?: unknown;
}

const CHECKOUT_ENDPOINT = 'https://api.polar.sh/v1/checkouts/';
const NO_STORE = 'no-store';

function logFailure(branch: string, details: Record<string, unknown> = {}): void {
  console.error(JSON.stringify({ event: 'buy_failed', branch, ...details }));
}

function errorResponse(status: number): Response {
  const body = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Checkout unavailable</title></head>
  <body>
    <h1>Checkout unavailable</h1>
    <p>We could not start checkout. Please try again or contact
      <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
  </body>
</html>`;

  return new Response(body, {
    status,
    headers: {
      'Cache-Control': NO_STORE,
      'Content-Type': 'text/html; charset=utf-8',
    },
  });
}

function checkoutUrl(body: unknown): string | null {
  const url = (body as CheckoutResponse)?.url;
  if (typeof url !== 'string') {
    return null;
  }

  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export async function onRequestGet({ env }: BuyRequestContext): Promise<Response> {
  const accessToken = env.POLAR_ACCESS_TOKEN?.trim();
  const launchDate = env.PRICE_LAUNCH_DATE?.trim();
  if (!accessToken || !launchDate) {
    logFailure('config_missing');
    return errorResponse(500);
  }

  const now = new Date();
  let quote;
  try {
    quote = priceQuote(now, launchDate);
  } catch {
    logFailure('quote_failed');
    return errorResponse(500);
  }

  const payload = {
    products: [POLAR_PRODUCT_ID],
    prices: {
      [POLAR_PRODUCT_ID]: [
        {
          amount_type: 'fixed',
          price_amount: quote.price_cents,
          price_currency: 'usd',
        },
      ],
    },
  };

  let response: Response;
  try {
    response = await fetch(CHECKOUT_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    logFailure('polar_fetch_failed');
    return errorResponse(502);
  }

  if (!response.ok) {
    let body = '<unavailable>';
    try {
      body = (await response.text()).replaceAll(accessToken, '[redacted]').slice(0, 300);
    } catch {
      // Keep the placeholder while preserving the original 502 response.
    }
    logFailure('polar_non_2xx', { status: response.status, body });
    return errorResponse(502);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    logFailure('polar_json_invalid');
    return errorResponse(502);
  }

  const url = checkoutUrl(body);
  if (!url) {
    logFailure('checkout_url_invalid');
    return errorResponse(502);
  }

  return new Response(null, {
    status: 302,
    headers: {
      'Cache-Control': NO_STORE,
      Location: url,
    },
  });
}
