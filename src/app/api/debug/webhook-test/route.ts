import { getRequestIdentity, isRateLimited } from '@/lib/rate-limit';

type TestWebhookRequest = {
  endpoint?: string;
  payload?: unknown;
};

export async function POST(request: Request) {
  try {
    const identity = getRequestIdentity(request);
    const limiter = isRateLimited(`debug:webhook-test:${identity}`, 20, 60_000);
    if (limiter.limited) {
      return Response.json({ ok: false, error: 'Rate limit exceeded.' }, { status: 429 });
    }

    const body = (await request.json()) as TestWebhookRequest;
    const endpoint = body.endpoint?.trim();

    if (!endpoint) {
      return Response.json({ ok: false, error: 'Missing endpoint.' }, { status: 400 });
    }

    const startedAt = Date.now();
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body.payload ?? {}),
    });

    const latencyMs = Date.now() - startedAt;
    const text = await upstream.text();

    return Response.json({
      ok: upstream.ok,
      status: upstream.status,
      latencyMs,
      responsePreview: text.slice(0, 1200),
    });
  } catch {
    return Response.json(
      { ok: false, error: 'Webhook test failed unexpectedly.' },
      { status: 500 }
    );
  }
}
