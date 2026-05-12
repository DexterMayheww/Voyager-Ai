import { getRequestIdentity, isRateLimited } from '@/lib/rate-limit';

export async function GET(request: Request) {
  try {
    const identity = getRequestIdentity(request);
    const limiter = isRateLimited(`debug:webhook-health:${identity}`, 60, 60_000);
    if (limiter.limited) {
      return Response.json({ ok: false, error: 'Rate limit exceeded.' }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const requestedUrl = searchParams.get('url')?.trim();
    const fallbackUrl =
      process.env.N8N_HEALTH_URL?.trim() ||
      process.env.N8N_WEBHOOK_BASE?.trim() ||
      '';
    const targetUrl = requestedUrl || fallbackUrl;

    if (!targetUrl) {
      return Response.json(
        { ok: false, error: 'No URL provided. Add ?url= or set N8N_HEALTH_URL.' },
        { status: 400 }
      );
    }

    const startedAt = Date.now();
    const upstream = await fetch(targetUrl, {
      method: 'GET',
      headers: { Accept: 'application/json,text/plain,*/*' },
    });
    const latencyMs = Date.now() - startedAt;

    return Response.json({
      ok: upstream.ok,
      status: upstream.status,
      latencyMs,
      url: targetUrl,
    });
  } catch {
    return Response.json({ ok: false, error: 'Health check failed.' }, { status: 500 });
  }
}
