import { CONTRACT_VERSION, type HomeWebhookRequest, type HomeWebhookResponse } from '@/lib/contracts';
import { homeWebhookResponseSchema } from '@/lib/contracts.schemas';
import { createSessionId, createTraceId, nowIso } from '@/lib/observability';
import { getRequestIdentity, isRateLimited } from '@/lib/rate-limit';
import { forwardToN8n } from '@/lib/n8n-webhook';

type N8nWrappedOutput = {
  output?: string;
};

function tryParseWrappedOutput(raw: unknown): HomeWebhookResponse | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as N8nWrappedOutput;
  if (!candidate.output || typeof candidate.output !== 'string') return null;

  const cleaned = candidate.output
    .replace(/^\s*```json\s*/i, '')
    .replace(/^\s*```\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();

  if (!cleaned) return null;

  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (!Array.isArray(parsed)) return null;

    const recommendations = parsed
      .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
      .map((item) => ({
        id: String(item.id ?? ''),
        title: String(item.title ?? ''),
        category: String(item.category ?? ''),
        lat: Number(item.lat),
        lng: Number(item.lng),
        distanceKm: Number(item.distanceKm),
      }))
      .filter(
        (item) =>
          item.id &&
          item.title &&
          item.category &&
          Number.isFinite(item.lat) &&
          Number.isFinite(item.lng) &&
          Number.isFinite(item.distanceKm)
      );

    if (!recommendations.length) return null;

    return {
      contractVersion: CONTRACT_VERSION,
      ok: true,
      recommendations,
    };
  } catch {
    return null;
  }
}

function fallbackHomeResponse(): HomeWebhookResponse {
  return {
    contractVersion: CONTRACT_VERSION,
    ok: true,
    recommendations: [
      {
        id: 'kangla',
        title: 'Kangla Fort',
        category: 'Historical',
        lat: 24.8174,
        lng: 93.9405,
        distanceKm: 0.4,
      },
      {
        id: 'imakeithel',
        title: 'Ima Keithel',
        category: 'Cultural',
        lat: 24.8078,
        lng: 93.9378,
        distanceKm: 1.8,
      },
      {
        id: 'govindajee',
        title: 'Shree Govindajee Temple',
        category: 'Religious',
        lat: 24.8142,
        lng: 93.9531,
        distanceKm: 1.5,
      },
      {
        id: 'rkcs',
        title: 'RKCS Art Museum',
        category: 'Art',
        lat: 24.8123,
        lng: 93.9324,
        distanceKm: 1.2,
      },
    ],
  };
}

export async function POST(request: Request) {
  try {
    const identity = getRequestIdentity(request);
    const limiter = isRateLimited(`home:${identity}`, 60, 60_000);
    if (limiter.limited) {
      return Response.json({ error: 'Rate limit exceeded. Please retry shortly.' }, { status: 429 });
    }

    const payload = (await request.json()) as Partial<HomeWebhookRequest> | null;
    const city = payload?.context?.city?.trim() || 'Imphal';

    const timestamp = nowIso();
    const requestPayload: HomeWebhookRequest = {
      contractVersion: CONTRACT_VERSION,
      page: 'home',
      userId: 'demo-user-01',
      timestamp,
      observability: {
        traceId: createTraceId(),
        sessionId: createSessionId(),
        clientSentAt: timestamp,
      },
      context: { city },
    };

    const endpoint = process.env.N8N_HOME_WEBHOOK_URL?.trim() || process.env.N8N_GUIDE_WEBHOOK_URL?.trim();
    if (!endpoint) {
      return Response.json(fallbackHomeResponse());
    }

    const n8nResponse = await forwardToN8n({
      endpoint,
      payload: requestPayload,
      traceId: requestPayload.observability.traceId,
      sessionId: requestPayload.observability.sessionId,
      page: requestPayload.page,
    });

    if (!n8nResponse.ok) {
      return Response.json(fallbackHomeResponse());
    }

    const raw = await n8nResponse.json();
    const parsed = homeWebhookResponseSchema.safeParse(raw);
    if (parsed.success) return Response.json(parsed.data);

    const wrapped = tryParseWrappedOutput(raw);
    if (wrapped) return Response.json(wrapped);

    return Response.json(fallbackHomeResponse());
  } catch {
    return Response.json(fallbackHomeResponse());
  }
}
