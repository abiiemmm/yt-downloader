import { isIP } from "node:net";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

// Periodically drop expired buckets so the map doesn't grow forever.
setInterval(
  () => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  },
  5 * 60 * 1000,
).unref?.();

/**
 * x-forwarded-for/x-real-ip are client-supplied unless a trusted reverse
 * proxy overwrites them. docker-compose.yml exposes this app's port
 * directly, so by default nothing strips a spoofed header — trusting it
 * would let every request claim a fresh "IP" and bypass rate limiting
 * entirely. Only read these headers when explicitly told a trusted proxy
 * sits in front (set TRUST_PROXY_HEADERS=true); otherwise fall back to a
 * shared bucket, which still caps total abuse even without per-client IPs.
 */
export function getClientIp(request: Request): string {
  if (process.env.TRUST_PROXY_HEADERS !== "true") return "unknown";

  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0].trim() || request.headers.get("x-real-ip");
  return ip && isIP(ip) ? ip : "unknown";
}

// Returns the seconds until a blocked request can be retried, or zero.
export function rateLimit(key: string, limit: number, windowMs: number): number {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return 0;
  }

  if (bucket.count >= limit) return Math.ceil((bucket.resetAt - now) / 1000);

  bucket.count += 1;
  return 0;
}
