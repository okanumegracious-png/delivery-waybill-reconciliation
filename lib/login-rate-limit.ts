type Bucket = { failures: number; blockedUntil: number; lastSeen: number };
const buckets = new Map<string, Bucket>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_EMAIL_FAILURES = 5;
const MAX_IP_FAILURES = 20;

function getBucket(key: string, now: number) {
  const current = buckets.get(key);
  if (!current || current.blockedUntil <= now && now - current.lastSeen > WINDOW_MS) {
    const fresh = { failures: 0, blockedUntil: 0, lastSeen: now };
    buckets.set(key, fresh);
    return fresh;
  }
  current.lastSeen = now;
  return current;
}

export function loginIsRateLimited(ip: string, email: string) {
  const now = Date.now();
  const emailBucket = getBucket("email:" + email, now);
  const ipBucket = getBucket("ip:" + ip, now);
  const blockedUntil = Math.max(emailBucket.blockedUntil, ipBucket.blockedUntil);
  return blockedUntil > now ? Math.ceil((blockedUntil - now) / 1000) : 0;
}

export function recordLoginFailure(ip: string, email: string) {
  const now = Date.now();
  const emailBucket = getBucket("email:" + email, now);
  const ipBucket = getBucket("ip:" + ip, now);
  emailBucket.failures += 1;
  ipBucket.failures += 1;
  const emailDelay = emailBucket.failures >= MAX_EMAIL_FAILURES ? Math.min(WINDOW_MS, 30_000 * 2 ** (emailBucket.failures - MAX_EMAIL_FAILURES)) : 0;
  const ipDelay = ipBucket.failures >= MAX_IP_FAILURES ? Math.min(WINDOW_MS, 30_000 * 2 ** (ipBucket.failures - MAX_IP_FAILURES)) : 0;
  emailBucket.blockedUntil = Math.max(emailBucket.blockedUntil, now + emailDelay);
  ipBucket.blockedUntil = Math.max(ipBucket.blockedUntil, now + ipDelay);
  if (buckets.size > 10_000) {
    for (const [key, value] of buckets) if (now - value.lastSeen > WINDOW_MS) buckets.delete(key);
  }
  return Math.max(emailDelay, ipDelay);
}

export function clearLoginFailures(ip: string, email: string) {
  buckets.delete("email:" + email);
  buckets.delete("ip:" + ip);
}
