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
  const url = (body as CheckoutResponse | null)?.url;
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
    return errorResponse(500);
  }

  const now = new Date();
  let quote;
  try {
    quote = priceQuote(now, launchDate);
  } catch {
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
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return errorResponse(502);
  }

  if (!response.ok) {
    return errorResponse(502);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return errorResponse(502);
  }

  const url = checkoutUrl(body);
  if (!url) {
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
