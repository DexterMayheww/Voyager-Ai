import type { ZodType } from 'zod';

type WebhookClientOptions<TResponse> = {
  endpoint: string;
  payload: unknown;
  timeoutMs?: number;
  retries?: number;
  responseSchema: ZodType<TResponse>;
  telemetry?: {
    traceId?: string;
    sessionId?: string;
    page?: string;
  };
};

const DEFAULT_TIMEOUT_MS = 10000;
const DEFAULT_RETRIES = 1;

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function postToWebhook<TResponse>({
  endpoint,
  payload,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  retries = DEFAULT_RETRIES,
  responseSchema,
  telemetry,
}: WebhookClientOptions<TResponse>): Promise<TResponse> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(telemetry?.traceId ? { 'x-voyager-trace-id': telemetry.traceId } : {}),
            ...(telemetry?.sessionId ? { 'x-voyager-session-id': telemetry.sessionId } : {}),
            ...(telemetry?.page ? { 'x-voyager-page': telemetry.page } : {}),
          },
          body: JSON.stringify(payload),
        },
        timeoutMs
      );

      if (!response.ok) {
        throw new Error(`Webhook call failed with status ${response.status}`);
      }

      const json = await response.json();
      return responseSchema.parse(json);
    } catch (error) {
      lastError = error;
      if (attempt === retries) break;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Unknown webhook error');
}
