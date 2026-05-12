type CacheEnvelope<T> = {
  cachedAt: number;
  data: T;
};

export function readPageCache<T>(key: string, maxAgeMs: number): T | null {
  if (typeof window === 'undefined') return null;

  const raw = window.localStorage.getItem(key);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed?.cachedAt || !('data' in parsed)) return null;
    if (Date.now() - parsed.cachedAt > maxAgeMs) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function writePageCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;

  const envelope: CacheEnvelope<T> = {
    cachedAt: Date.now(),
    data,
  };
  window.localStorage.setItem(key, JSON.stringify(envelope));
}

export function clearPageCache(key: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(key);
}
