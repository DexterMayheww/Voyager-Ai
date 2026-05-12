import { createHmac } from 'crypto';

type ForwardOptions = {
  endpoint: string;
  payload: unknown;
  traceId: string;
  sessionId: string;
  page: string;
};

function basicAuthHeader(): string | null {
  const user = process.env.N8N_BASIC_AUTH_USER;
  const pass = process.env.N8N_BASIC_AUTH_PASS;
  if (!user || !pass) return null;
  return `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;
}

function createSignature(body: string): string | null {
  const secret = process.env.N8N_SIGNING_SECRET;
  if (!secret) return null;
  return createHmac('sha256', secret).update(body).digest('hex');
}

export async function forwardToN8n({
  endpoint,
  payload,
  traceId,
  sessionId,
  page,
}: ForwardOptions): Promise<Response> {
  const body = JSON.stringify(payload);
  const auth = basicAuthHeader();
  const signature = createSignature(body);

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'x-voyager-trace-id': traceId,
    'x-voyager-session-id': sessionId,
    'x-voyager-page': page,
  };

  if (auth) headers.Authorization = auth;
  if (signature) headers['x-voyager-signature'] = signature;

  return fetch(endpoint, {
    method: 'POST',
    headers,
    body,
  });
}
