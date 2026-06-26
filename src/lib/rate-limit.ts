import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

let limiter: Ratelimit | null = null;

function get(): Ratelimit | null {
  if (limiter) return limiter;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  const redis = new Redis({ url, token });
  limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(3, "60 s"),
    analytics: true,
    prefix: "invisalign:gen",
  });
  return limiter;
}

/**
 * Rate-limit a key (typically userId). Returns null when no limiter is
 * configured (e.g. local dev without Upstash). Throws when limit hit.
 */
export class RateLimitError extends Error {
  constructor(public retryAfterSec: number) {
    super("RATE_LIMIT");
  }
}

// In-memory sliding window, used when Upstash isn't configured (prod default).
// Per-process (one instance here), resets on restart — enough to stop a single
// authenticated user from hammering the expensive generate endpoint.
const MEM_LIMIT = 5;
const MEM_WINDOW_MS = 60_000;
const memHits = new Map<string, number[]>();

function enforceInMemory(key: string) {
  const now = Date.now();
  const hits = (memHits.get(key) ?? []).filter((t) => t > now - MEM_WINDOW_MS);
  if (hits.length >= MEM_LIMIT) {
    const retryAfter = Math.max(
      1,
      Math.ceil((hits[0] + MEM_WINDOW_MS - now) / 1000),
    );
    throw new RateLimitError(retryAfter);
  }
  hits.push(now);
  memHits.set(key, hits);
}

export async function enforce(key: string) {
  const rl = get();
  if (!rl) {
    enforceInMemory(key);
    return;
  }
  const result = await rl.limit(key);
  if (!result.success) {
    const retryAfter = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
    throw new RateLimitError(retryAfter);
  }
}
