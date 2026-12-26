export const WORKSPACE_LIMITS = {
  MAX_UPLOAD_BYTES: 2 * 1024 * 1024, // 2 MB JSON payload limit
  MAX_UPLOAD_ROWS: 5000,
  MAX_PREVIEW_ROWS: 2000,
  MAX_QUESTION_CHARS: 1000,
  MAX_HISTORY_TURNS: 10,
  MAX_REQUESTS_PER_MIN: 30,
} as const;

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(
  key: string,
  limit: number = WORKSPACE_LIMITS.MAX_REQUESTS_PER_MIN,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || now >= existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
