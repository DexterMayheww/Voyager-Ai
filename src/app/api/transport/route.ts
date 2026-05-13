import { CONTRACT_VERSION, type TransportWebhookRequest, type TransportWebhookResponse } from '@/lib/contracts';
import { transportWebhookResponseSchema } from '@/lib/contracts.schemas';
import { createSessionId, createTraceId, nowIso } from '@/lib/observability';
import { forwardToN8n } from '@/lib/n8n-webhook';
import { getRequestIdentity, isRateLimited } from '@/lib/rate-limit';

function fallbackTransportResponse(traceId: string): TransportWebhookResponse {
  return {
    contractVersion: CONTRACT_VERSION,
    ok: true,
    traceId,
    taxis: [],
    autoParking: [],
    traffic: [],
  };
}

export async function POST(request: Request) {
  try {
    const identity = getRequestIdentity(request);
    const limiter = isRateLimited(`transport:${identity}`, 60, 60_000);
    if (limiter.limited) {
      return Response.json({ error: 'Rate limit exceeded. Please retry shortly.' }, { status: 429 });
    }

    const payload = (await request.json()) as Partial<TransportWebhookRequest> | null;
    const timestamp = nowIso();
    const traceId = createTraceId();
    const sessionId = createSessionId();

    const requestPayload: TransportWebhookRequest = {
      contractVersion: CONTRACT_VERSION,
      page: 'transport',
      userId: payload?.userId?.trim() || 'demo-user-01',
      timestamp,
      observability: {
        traceId,
        sessionId,
        clientSentAt: timestamp,
      },
      ...(payload?.route?.from && payload?.route?.to
        ? { route: { from: payload.route.from, to: payload.route.to } }
        : {}),
    };

    const endpoint =
      process.env.N8N_TRANSPORT_WEBHOOK_URL?.trim() ||
      'https://dextermayy.app.n8n.cloud/webhook/voyager-transport';

    const n8nResponse = await forwardToN8n({
      endpoint,
      payload: requestPayload,
      traceId,
      sessionId,
      page: requestPayload.page,
    });

    if (!n8nResponse.ok) {
      return Response.json(fallbackTransportResponse(traceId));
    }

    const raw = await n8nResponse.json();
    const parsed = transportWebhookResponseSchema.safeParse(raw);
    if (parsed.success) return Response.json(parsed.data);

    return Response.json(fallbackTransportResponse(traceId));
  } catch {
    return Response.json(fallbackTransportResponse(createTraceId()));
  }
}
