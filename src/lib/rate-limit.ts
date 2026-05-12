type Entry = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Entry>();

export function isRateLimited(
  key: string,
  limit: number,
  windowMs: number
): { limited: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || now >= current.resetAt) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { limited: false, remaining: limit - 1, resetAt };
  }

  current.count += 1;
  const remaining = Math.max(0, limit - current.count);
  const limited = current.count > limit;

  return { limited, remaining, resetAt: current.resetAt };
}

export function getRequestIdentity(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const ip = forwarded?.split(',')[0]?.trim() || realIp || 'unknown-ip';
  const ua = request.headers.get('user-agent') || 'unknown-ua';
  return `${ip}:${ua.slice(0, 64)}`;
}
