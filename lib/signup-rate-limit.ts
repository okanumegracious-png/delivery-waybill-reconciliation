type SignupBucket = { attempts: number; resetAt: number };
const buckets = new Map<string, SignupBucket>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export function checkSignupRateLimit(ip: string, now = Date.now()) {
  const bucket = buckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(ip, { attempts: 1, resetAt: now + WINDOW_MS });
    return 0;
  }
  if (bucket.attempts >= MAX_ATTEMPTS) return Math.ceil((bucket.resetAt - now) / 1000);
  bucket.attempts += 1;
  return 0;
}
