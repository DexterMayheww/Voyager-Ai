import { CONTRACT_VERSION, type PlacesWebhookRequest, type PlacesWebhookResponse } from '@/lib/contracts';
import { placesWebhookResponseSchema } from '@/lib/contracts.schemas';
import { createSessionId, createTraceId, nowIso } from '@/lib/observability';
import { getRequestIdentity, isRateLimited } from '@/lib/rate-limit';
import { forwardToN8n } from '@/lib/n8n-webhook';

function fallbackPlacesResponse(traceId: string): PlacesWebhookResponse {
  return {
    contractVersion: CONTRACT_VERSION,
    ok: true,
    traceId,
    sections: {},
  };
}

export async function POST(request: Request) {
  try {
    const identity = getRequestIdentity(request);
    const limiter = isRateLimited(`places:${identity}`, 60, 60_000);
    if (limiter.limited) {
      return Response.json({ error: 'Rate limit exceeded. Please retry shortly.' }, { status: 429 });
    }

    const payload = (await request.json()) as Partial<PlacesWebhookRequest> | null;
    const city = payload?.filters?.context?.city?.trim() || 'Imphal';
    const categories = payload?.filters?.categories;
    const maxDistanceKm = payload?.filters?.maxDistanceKm;

    const timestamp = nowIso();
    const requestPayload: PlacesWebhookRequest = {
      contractVersion: CONTRACT_VERSION,
      page: 'places',
      userId: 'demo-user-01',
      timestamp,
      observability: {
        traceId: createTraceId(),
        sessionId: createSessionId(),
        clientSentAt: timestamp,
      },
      filters: {
        ...(categories?.length ? { categories } : {}),
        ...(typeof maxDistanceKm === 'number' ? { maxDistanceKm } : {}),
        context: {
          city,
        },
      },
    };

    const endpoint =
      process.env.N8N_PLACES_WEBHOOK_URL?.trim() ||
      'https://dextermayy.app.n8n.cloud/webhook/voyager-places';

    const n8nResponse = await forwardToN8n({
      endpoint,
      payload: requestPayload,
      traceId: requestPayload.observability.traceId,
      sessionId: requestPayload.observability.sessionId,
      page: requestPayload.page,
    });

    if (!n8nResponse.ok) {
      return Response.json(fallbackPlacesResponse(requestPayload.observability.traceId));
    }

    const raw = await n8nResponse.json();
    const parsed = placesWebhookResponseSchema.safeParse(raw);
    if (parsed.success) return Response.json(parsed.data);

    return Response.json(fallbackPlacesResponse(requestPayload.observability.traceId));
  } catch {
    return Response.json(fallbackPlacesResponse(createTraceId()));
  }
}
