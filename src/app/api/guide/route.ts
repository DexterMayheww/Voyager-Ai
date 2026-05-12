import { CONTRACT_VERSION, type ChatMessage, type GuideWebhookRequest, type GuideWebhookResponse } from '@/lib/contracts';
import { guideWebhookRequestSchema, guideWebhookResponseSchema } from '@/lib/contracts.schemas';
import { forwardToN8n } from '@/lib/n8n-webhook';
import { getRequestIdentity, isRateLimited } from '@/lib/rate-limit';

type OpenAIResponse = {
  output_text?: string;
};

const SYSTEM_PROMPT =
  'You are Voyager AI, a helpful travel assistant for Imphal, Manipur. Give practical, concise advice on places, transport, fares, food, stays, and safety. If information is uncertain, clearly say it is an estimate.';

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
    const n8nGuideUrl = process.env.N8N_GUIDE_WEBHOOK_URL;

    console.info('[guide.request]', {
      traceId,
      sessionId,
      page: parsedBody.data.page,
      messageCount: messages.length,
      queueMs: Date.now() - startedAt,
    });

    if (n8nGuideUrl) {
      const n8nResponse = await forwardToN8n({
        endpoint: n8nGuideUrl,
        payload: parsedBody.data,
        traceId,
        sessionId,
        page: parsedBody.data.page,
      });

      if (n8nResponse.ok) {
        const rawN8nJson = await n8nResponse.json();
        const parsedN8n = guideWebhookResponseSchema.safeParse(rawN8nJson);
        if (parsedN8n.success) {
          return Response.json(parsedN8n.data);
        }
      }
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
