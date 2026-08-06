import { NextRequest } from "next/server";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

// Periodically drop expired buckets so the map doesn't grow forever.
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, 5 * 60 * 1000).unref?.();

/**
 * x-forwarded-for/x-real-ip are client-supplied unless a trusted reverse
 * proxy overwrites them. docker-compose.yml exposes this app's port
 * directly, so by default nothing strips a spoofed header — trusting it
 * would let every request claim a fresh "IP" and bypass rate limiting
 * entirely. Only read these headers when explicitly told a trusted proxy
 * sits in front (set TRUST_PROXY_HEADERS=true); otherwise fall back to a
 * shared bucket, which still caps total abuse even without per-client IPs.
 */
export function getClientIp(request: NextRequest): string {
  if (process.env.TRUST_PROXY_HEADERS !== "true") return "unknown";

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

/**
 * Fixed-window rate limiter, in-memory (single-instance only).
 * Returns true if the request is allowed, false if it should be rejected.
 */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (bucket.count >= limit) return false;

  bucket.count += 1;
  return true;
}
