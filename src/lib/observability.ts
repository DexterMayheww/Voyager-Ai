import { randomUUID } from 'crypto';

export function createTraceId(): string {
  return `trace-${randomUUID()}`;
}

export function createSessionId(): string {
  return `sess-${randomUUID()}`;
}

export function getClientSessionId(storageKey = 'voyager:session-id:v1'): string {
  if (typeof window === 'undefined') return 'server-session';
  const existing = window.localStorage.getItem(storageKey);
  if (existing) return existing;
  const created = `sess-${globalThis.crypto.randomUUID()}`;
  window.localStorage.setItem(storageKey, created);
  return created;
}

export function createClientTraceId(): string {
  if (typeof window === 'undefined') return 'server-trace';
  return `trace-${globalThis.crypto.randomUUID()}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
