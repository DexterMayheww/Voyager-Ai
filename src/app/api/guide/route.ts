import { CONTRACT_VERSION, type ChatMessage, type GuideWebhookRequest, type GuideWebhookResponse } from '@/lib/contracts';
import { guideWebhookRequestSchema, guideWebhookResponseSchema } from '@/lib/contracts.schemas';
import { forwardToN8n } from '@/lib/n8n-webhook';
import { getRequestIdentity, isRateLimited } from '@/lib/rate-limit';

type OpenAIResponse = {
  output_text?: string;
};

type N8nGuideEnvelope = {
  json?: unknown;
  output?: unknown;
  data?: unknown;
  body?: unknown;
};

const SYSTEM_PROMPT =
  'You are Voyager AI, a helpful travel assistant for Imphal, Manipur. Give practical, concise advice on places, transport, fares, food, stays, and safety. If information is uncertain, clearly say it is an estimate.';
const GUIDE_WEBHOOK_URL = 'https://dextermayy.app.n8n.cloud/webhook/voyager-guide';

function normalizeGuideResponse(raw: unknown): GuideWebhookResponse | null {
  const direct = guideWebhookResponseSchema.safeParse(raw);
  if (direct.success) return direct.data;

  const parseInner = (value: unknown): GuideWebhookResponse | null => {
    const parsed = guideWebhookResponseSchema.safeParse(value);
    if (parsed.success) return parsed.data;

    if (typeof value === 'string') {
      const cleaned = value
        .replace(/^\s*```json\s*/i, '')
        .replace(/^\s*```\s*/i, '')
        .replace(/\s*```\s*$/i, '')
        .trim();
      if (!cleaned) return null;
      try {
        const json = JSON.parse(cleaned) as unknown;
        const reparsed = guideWebhookResponseSchema.safeParse(json);
        return reparsed.success ? reparsed.data : null;
      } catch {
        return null;
      }
    }

    return null;
  };

  if (Array.isArray(raw)) {
    for (const item of raw) {
      const parsedItem = parseInner(item);
      if (parsedItem) return parsedItem;
      if (item && typeof item === 'object') {
        const envelope = item as N8nGuideEnvelope;
        const candidates = [envelope.json, envelope.output, envelope.data, envelope.body];
        for (const candidate of candidates) {
          const parsedCandidate = parseInner(candidate);
          if (parsedCandidate) return parsedCandidate;
        }
      }
    }
  }

  if (raw && typeof raw === 'object') {
    const envelope = raw as N8nGuideEnvelope;
    const candidates = [envelope.json, envelope.output, envelope.data, envelope.body];
    for (const candidate of candidates) {
      const parsedCandidate = parseInner(candidate);
      if (parsedCandidate) return parsedCandidate;
    }
  }

  return null;
}

function buildFallbackReply(userText: string): string {
  const lower = userText.toLowerCase();

  if (lower.includes('taxi') || lower.includes('fare') || lower.includes('auto')) {
    return 'Estimated local fare guidance: short city rides often start around Rs 100 to Rs 150 for taxis and Rs 50 to Rs 90 for autos. Traffic can add a surge. Share your source and destination and I can suggest a tighter estimate.';
  }

  if (lower.includes('hospital') || lower.includes('emergency')) {
    return 'For emergencies, prioritize the nearest major hospital and call local emergency services immediately. In Imphal, larger hospitals include RIMS, JNIMS, and Shija. If you share your area, I can suggest the quickest option.';
  }

  if (lower.includes('plan') || lower.includes('itinerary')) {
    return 'Suggested 1-day plan: morning at Kangla Fort, lunch at a local Manipuri restaurant, afternoon shopping at Ima Keithel, and evening at a cafe near Keishampat. I can customize this by budget and pace.';
  }

  return 'I can help with places to visit, transport routes, fare estimates, food recommendations, and stay options in Imphal. Tell me your location, budget, and time available for more specific suggestions.';
}

export async function POST(request: Request) {
  try {
    const startedAt = Date.now();
    const identity = getRequestIdentity(request);
    const limiter = isRateLimited(`guide:${identity}`, 30, 60_000);
    if (limiter.limited) {
      return Response.json({ error: 'Rate limit exceeded. Please retry shortly.' }, { status: 429 });
    }

    const rawBody = (await request.json()) as Partial<GuideWebhookRequest> & { messages?: ChatMessage[] };
    const parsedBody = guideWebhookRequestSchema.safeParse(rawBody);

    if (!parsedBody.success) {
      return Response.json({ error: 'Invalid guide request payload.' }, { status: 400 });
    }

    const messages = parsedBody.data.messages;
    const { traceId, sessionId } = parsedBody.data.observability;
    const latestUserMessage = [...messages].reverse().find((message) => message.role === 'user');

    if (!latestUserMessage?.content?.trim()) {
      return Response.json({ error: 'Please send a user message.' }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    const model = 'gpt-4.1-mini';
    console.info('[guide.request]', {
      traceId,
      sessionId,
      page: parsedBody.data.page,
      messageCount: messages.length,
      queueMs: Date.now() - startedAt,
    });

    try {
      const n8nResponse = await forwardToN8n({
        endpoint: GUIDE_WEBHOOK_URL,
        payload: parsedBody.data,
        traceId,
        sessionId,
        page: parsedBody.data.page,
      });

      if (n8nResponse.ok) {
        const rawN8nText = await n8nResponse.text();
        let rawN8nBody: unknown = rawN8nText;
        try {
          rawN8nBody = JSON.parse(rawN8nText) as unknown;
        } catch {
          rawN8nBody = rawN8nText;
        }

        const parsedN8n = normalizeGuideResponse(rawN8nBody);
        if (parsedN8n) {
          return Response.json(parsedN8n);
        }
      }
    } catch {
      // Fall through to OpenAI/local fallback if webhook is unreachable.
    }

    if (!apiKey) {
      const fallbackResponse: GuideWebhookResponse = {
        contractVersion: CONTRACT_VERSION,
        ok: true,
        traceId,
        reply: buildFallbackReply(latestUserMessage.content),
        metadata: {
          model: 'local-fallback',
          latencyMs: Date.now() - startedAt,
        },
      };
      return Response.json(fallbackResponse);
    }

    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...messages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
        ],
      }),
    });

    if (!upstream.ok) {
      const fallbackResponse: GuideWebhookResponse = {
        contractVersion: CONTRACT_VERSION,
        ok: true,
        traceId,
        reply: buildFallbackReply(latestUserMessage.content),
        metadata: {
          model,
          latencyMs: Date.now() - startedAt,
        },
      };
      return Response.json(fallbackResponse);
    }

    const data = (await upstream.json()) as OpenAIResponse;
    const reply = data.output_text?.trim() || buildFallbackReply(latestUserMessage.content);

    const responseBody: GuideWebhookResponse = {
      contractVersion: CONTRACT_VERSION,
      ok: true,
      traceId,
      reply,
      sources: [
        { title: 'Voyager AI Response' },
      ],
      metadata: {
        model,
        latencyMs: Date.now() - startedAt,
      },
    };

    return Response.json(responseBody);
  } catch {
    return Response.json({ error: 'Unexpected server error.' }, { status: 500 });
  }
}
